# Nutrition API Verification Script
# Tests food-log CRUD, summaries, and user isolation

$ErrorActionPreference = "Stop"
$baseUrl = "http://localhost:5000"
$sessionA = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$sessionB = New-Object Microsoft.PowerShell.Commands.WebRequestSession

$timestamp = Get-Date -Format "yyyyMMddHHmmss"
$emailA = "nutrition-test-a-$timestamp@example.com"
$emailB = "nutrition-test-b-$timestamp@example.com"
$password = "TestPass123"

$results = @()

function Write-Step($message) {
    Write-Host "`n=== $message ===" -ForegroundColor Cyan
}

function Check($name, $condition, $detail) {
    if ($condition) {
        Write-Host "[PASS] $name" -ForegroundColor Green
        return $true
    } else {
        Write-Host "[FAIL] $name - $detail" -ForegroundColor Red
        return $false
    }
}

# 1. Sign up user A
Write-Step "Sign up user A ($emailA)"
$signupBody = @{ email = $emailA; password = $password } | ConvertTo-Json
$signupA = Invoke-RestMethod -Uri "$baseUrl/api/auth/signup" -Method Post -Body $signupBody -ContentType "application/json" -WebSession $sessionA
$results += Check "User A signup" ($null -ne $signupA.user.id) "Signup failed"
$userIdA = $signupA.user.id

# 2. Sign up user B
Write-Step "Sign up user B ($emailB)"
$signupB = Invoke-RestMethod -Uri "$baseUrl/api/auth/signup" -Method Post -Body $signupBody -ContentType "application/json" -WebSession $sessionB
$results += Check "User B signup" ($null -ne $signupB.user.id) "Signup failed"
$userIdB = $signupB.user.id

# 3. Fetch food items
Write-Step "Fetch food items"
$foods = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/foods?limit=5" -WebSession $sessionA
$results += Check "Food items returned" ($foods.Count -gt 0) "No foods found"
$foodItemId = $foods[0].id
$foodName = $foods[0].name
Write-Host "Using food: $foodName ($foodItemId)"

# 4. User A creates a food log
Write-Step "User A creates food log"
$logBody = @{
    foodItemId = $foodItemId
    date = "2026-08-18"
    mealType = "LUNCH"
    servings = 2
    notes = "isolation-test-a"
} | ConvertTo-Json
$logA = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs" -Method Post -Body $logBody -ContentType "application/json" -WebSession $sessionA
$results += Check "User A log created" ($null -ne $logA.id) "Log creation failed"
$logAId = $logA.id
Write-Host "Log A ID: $logAId"

# 5. User B creates a food log
Write-Step "User B creates food log"
$logBodyB = @{
    foodItemId = $foodItemId
    date = "2026-08-18"
    mealType = "BREAKFAST"
    servings = 1
    notes = "isolation-test-b"
} | ConvertTo-Json
$logB = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs" -Method Post -Body $logBodyB -ContentType "application/json" -WebSession $sessionB
$results += Check "User B log created" ($null -ne $logB.id) "Log creation failed"
$logBId = $logB.id
Write-Host "Log B ID: $logBId"

# 6. User A fetches logs - should only see their own
Write-Step "User A fetches logs (isolation check)"
$logsA = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs?date=2026-08-18" -WebSession $sessionA
$userALogIds = @($logsA | ForEach-Object { $_.id })
$results += Check "User A sees only own logs" ($userALogIds -contains $logAId -and $userALogIds -notcontains $logBId) "Isolation violated: User A saw User B's log"
$results += Check "User A log has correct note" ($logsA[0].notes -eq "isolation-test-a") "Wrong note on User A log"

# 7. User B fetches logs - should only see their own
Write-Step "User B fetches logs (isolation check)"
$logsB = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs?date=2026-08-18" -WebSession $sessionB
$userBLogIds = @($logsB | ForEach-Object { $_.id })
$results += Check "User B sees only own logs" ($userBLogIds -contains $logBId -and $userBLogIds -notcontains $logAId) "Isolation violated: User B saw User A's log"
$results += Check "User B log has correct note" ($logsB[0].notes -eq "isolation-test-b") "Wrong note on User B log"

# 8. User A tries to update User B's log (should fail with 404)
Write-Step "Cross-user update attempt (should fail)"
try {
    $updateBody = @{ servings = 5 } | ConvertTo-Json
    Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs/$logBId" -Method Put -Body $updateBody -ContentType "application/json" -WebSession $sessionA | Out-Null
    $results += Check "Cross-user update blocked" $false "User A was able to update User B's log"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    $results += Check "Cross-user update blocked" ($statusCode -eq 404) "Expected 404, got $statusCode"
}

# 9. User A tries to delete User B's log (should fail with 404)
Write-Step "Cross-user delete attempt (should fail)"
try {
    Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs/$logBId" -Method Delete -WebSession $sessionA | Out-Null
    $results += Check "Cross-user delete blocked" $false "User A was able to delete User B's log"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    $results += Check "Cross-user delete blocked" ($statusCode -eq 404) "Expected 404, got $statusCode"
}

# 10. User A updates own log
Write-Step "User A updates own log"
$updateBodyA = @{ servings = 3; mealType = "DINNER" } | ConvertTo-Json
$updatedLogA = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs/$logAId" -Method Put -Body $updateBodyA -ContentType "application/json" -WebSession $sessionA
$results += Check "User A updated own log" ($updatedLogA.servings -eq 3 -and $updatedLogA.mealType -eq "DINNER") "Update failed"

# 11. Daily summary for User A
Write-Step "Daily summary for User A"
$summaryA = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/summary/daily?date=2026-08-18" -WebSession $sessionA
$results += Check "User A summary has logs" ($summaryA.logsCount -eq 1) "Expected 1 log, got $($summaryA.logsCount)"
$results += Check "User A summary calories > 0" ($summaryA.totals.calories -gt 0) "Calories should be > 0"

# 12. Daily summary for User B
Write-Step "Daily summary for User B"
$summaryB = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/summary/daily?date=2026-08-18" -WebSession $sessionB
$results += Check "User B summary has logs" ($summaryB.logsCount -eq 1) "Expected 1 log, got $($summaryB.logsCount)"

# 13. Weekly summary
Write-Step "Weekly summary for User A"
$weeklyA = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/summary/weekly?date=2026-08-18" -WebSession $sessionA
$results += Check "Weekly summary has 7 days" ($weeklyA.days.Count -eq 7) "Expected 7 days, got $($weeklyA.days.Count)"

# 14. Nutrition profile
Write-Step "Nutrition profile for User A"
try {
    $profileA = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/profile" -WebSession $sessionA
    $results += Check "Nutrition profile fetched" ($null -ne $profileA.nutritionProfile) "Profile fetch failed"
} catch {
    $results += Check "Nutrition profile fetched" $false "Profile fetch failed: $_"
}

# 15. User A deletes own log
Write-Step "User A deletes own log"
$deleteResult = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs/$logAId" -Method Delete -WebSession $sessionA
$results += Check "User A deleted own log" ($deleteResult.message -eq "Food log removed successfully") "Delete failed"

# 16. User B deletes own log
Write-Step "User B deletes own log"
$deleteResultB = Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs/$logBId" -Method Delete -WebSession $sessionB
$results += Check "User B deleted own log" ($deleteResultB.message -eq "Food log removed successfully") "Delete failed"

# 17. Unauthenticated access should fail
Write-Step "Unauthenticated access check"
try {
    Invoke-RestMethod -Uri "$baseUrl/api/nutrition/logs" | Out-Null
    $results += Check "Unauthenticated access blocked" $false "Unauthenticated request succeeded"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    $results += Check "Unauthenticated access blocked" ($statusCode -eq 401) "Expected 401, got $statusCode"
}

# Summary
Write-Host "`n========================================" -ForegroundColor Yellow
Write-Host "NUTRITION API TEST RESULTS" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Yellow
$passCount = @($results | Where-Object { $_ }).Count
$failCount = @($results | Where-Object { -not $_ }).Count
Write-Host "Passed: $passCount / $($results.Count)" -ForegroundColor Green
Write-Host "Failed: $failCount" -ForegroundColor Red
if ($failCount -eq 0) {
    Write-Host "ALL TESTS PASSED" -ForegroundColor Green
    exit 0
} else {
    Write-Host "SOME TESTS FAILED" -ForegroundColor Red
    exit 1
}