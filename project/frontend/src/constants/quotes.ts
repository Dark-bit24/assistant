export interface DailyQuote {
  id: string
  text: string
  author: string
}

export const dailyQuotes: DailyQuote[] = [
  { id: 'q1', text: 'The present is theirs; the future, for which I really worked, is mine.', author: 'Nikola Tesla' },
  { id: 'q2', text: 'If you want to find the secrets of the universe, think in terms of energy, frequency and vibration.', author: 'Nikola Tesla' },
  { id: 'q3', text: 'I do not think you can name many great inventions that have been made by married men—focus and solitude build breakthroughs.', author: 'Nikola Tesla' },
  { id: 'q4', text: 'Our virtues and our failings are inseparable, like force and matter. When they separate, man is no more.', author: 'Nikola Tesla' },
  { id: 'q5', text: 'The day science begins to study non-physical phenomena, it will make more progress in one decade than in all the previous centuries.', author: 'Nikola Tesla' },
  { id: 'q6', text: 'Invention is the most important product of man’s creative brain.', author: 'Nikola Tesla' },
  { id: 'q7', text: 'Imagination is more important than knowledge. Knowledge is limited. Imagination encircles the world.', author: 'Albert Einstein' },
  { id: 'q8', text: 'In the middle of difficulty lies opportunity.', author: 'Albert Einstein' },
  { id: 'q9', text: 'You have power over your mind — not outside events. Realize this, and you will find strength.', author: 'Marcus Aurelius' },
  { id: 'q10', text: 'Waste no more time arguing about what a good man should be. Be one.', author: 'Marcus Aurelius' },
  { id: 'q11', text: 'It always seems impossible until it is done.', author: 'Nelson Mandela' },
  { id: 'q12', text: 'Success is not final, failure is not fatal: it is the courage to continue that counts.', author: 'Winston Churchill' },
  { id: 'q13', text: 'Genius is one percent inspiration and ninety-nine percent perspiration.', author: 'Thomas Edison' },
  { id: 'q14', text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', author: 'Aristotle' },
  { id: 'q15', text: 'Do what you can, with what you have, where you are.', author: 'Theodore Roosevelt' },
  { id: 'q16', text: 'He who has a why to live can bear almost any how.', author: 'Friedrich Nietzsche' },
  { id: 'q17', text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { id: 'q18', text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { id: 'q19', text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { id: 'q20', text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { id: 'q21', text: 'Small daily improvements are the key to staggering long-term results.', author: 'Robin Sharma' },
  { id: 'q22', text: 'Luck is what happens when preparation meets opportunity.', author: 'Seneca' },
  { id: 'q23', text: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci' },
  { id: 'q24', text: 'Nothing in life is to be feared, it is only to be understood. Now is the time to understand more.', author: 'Marie Curie' },
  { id: 'q25', text: 'Energy and persistence conquer all things.', author: 'Benjamin Franklin' },
  { id: 'q26', text: 'What you do today can improve all your tomorrows.', author: 'Ralph Marston' },
  { id: 'q27', text: 'Act as if what you do makes a difference. It does.', author: 'William James' },
  { id: 'q28', text: 'The best way to predict the future is to invent it.', author: 'Alan Kay' },
]

export function getQuoteById(id: string): DailyQuote | undefined {
  return dailyQuotes.find((q) => q.id === id)
}
