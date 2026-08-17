const QUOTES = [
  "The body achieves what the mind believes.",
  "Strength does not come from the body. It comes from the will.",
  "You don't have to be extreme, just consistent.",
  "Small steps every day add up to big results.",
  "Discipline is choosing what you want most over what you want now.",
  "The only bad workout is the one that didn't happen.",
  "Push yourself, because no one else is going to do it for you.",
  "Rest is part of the training, not a reward for it.",
  "Your future self is watching you right now through your memories.",
  "Progress is progress, no matter how small.",
];

function getDailyQuote(date: Date): string {
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayIndex = Math.floor(startOfDay.getTime() / 86_400_000);
  return QUOTES[dayIndex % QUOTES.length];
}

export function DailyQuote() {
  const quote = getDailyQuote(new Date());

  return (
    <blockquote className="daily-quote">
      <p>"{quote}"</p>
    </blockquote>
  );
}