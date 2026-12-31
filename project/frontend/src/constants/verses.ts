export interface BibleVerse {
  id: string
  reference: string
  text: string
  slot: 'morning' | 'bedtime'
}

export const morningVerses: BibleVerse[] = [
  { id: 'm1', reference: 'Lamentations 3:22-23', text: 'The steadfast love of the Lord never ceases; his mercies never come to an end; they are new every morning.', slot: 'morning' },
  { id: 'm2', reference: 'Psalm 118:24', text: 'This is the day that the Lord has made; let us rejoice and be glad in it.', slot: 'morning' },
  { id: 'm3', reference: 'Proverbs 16:3', text: 'Commit your work to the Lord, and your plans will be established.', slot: 'morning' },
  { id: 'm4', reference: 'Joshua 1:9', text: 'Be strong and courageous. Do not be frightened, and do not be dismayed, for the Lord your God is with you wherever you go.', slot: 'morning' },
  { id: 'm5', reference: 'Psalm 5:3', text: 'O Lord, in the morning you hear my voice; in the morning I prepare a sacrifice for you and watch.', slot: 'morning' },
  { id: 'm6', reference: 'Isaiah 40:31', text: 'They who wait for the Lord shall renew their strength; they shall mount up with wings like eagles.', slot: 'morning' },
  { id: 'm7', reference: 'Colossians 3:23', text: 'Whatever you do, work heartily, as for the Lord and not for men.', slot: 'morning' },
  { id: 'm8', reference: 'Psalm 143:8', text: 'Let me hear in the morning of your steadfast love, for in you I trust. Make me know the way I should go.', slot: 'morning' },
  { id: 'm9', reference: 'Proverbs 3:5-6', text: 'Trust in the Lord with all your heart, and do not lean on your own understanding. In all your ways acknowledge him.', slot: 'morning' },
  { id: 'm10', reference: 'Philippians 4:13', text: 'I can do all things through him who strengthens me.', slot: 'morning' },
  { id: 'm11', reference: 'Psalm 90:17', text: 'Let the favor of the Lord our God be upon us, and establish the work of our hands upon us.', slot: 'morning' },
  { id: 'm12', reference: 'Matthew 6:33', text: 'But seek first the kingdom of God and his righteousness, and all these things will be added to you.', slot: 'morning' },
  { id: 'm13', reference: 'Romans 8:28', text: 'And we know that for those who love God all things work together for good.', slot: 'morning' },
  { id: 'm14', reference: 'James 1:5', text: 'If any of you lacks wisdom, let him ask God, who gives generously to all without reproach, and it will be given him.', slot: 'morning' },
  { id: 'm15', reference: 'Psalm 37:5', text: 'Commit your way to the Lord; trust in him, and he will act.', slot: 'morning' },
  { id: 'm16', reference: '1 Corinthians 16:13', text: 'Be watchful, stand firm in the faith, act like men, be strong.', slot: 'morning' },
  { id: 'm17', reference: 'Psalm 23:1-3', text: 'The Lord is my shepherd; I shall not want. He restores my soul.', slot: 'morning' },
  { id: 'm18', reference: 'Jeremiah 29:11', text: 'For I know the plans I have for you, declares the Lord, plans for welfare and not for evil, to give you a future and a hope.', slot: 'morning' },
  { id: 'm19', reference: 'Hebrews 12:1', text: 'Let us run with endurance the race that is set before us.', slot: 'morning' },
  { id: 'm20', reference: '2 Timothy 1:7', text: 'For God gave us a spirit not of fear but of power and love and self-control.', slot: 'morning' },
  { id: 'm21', reference: 'Psalm 121:1-2', text: 'I lift up my eyes to the hills. From where does my help come? My help comes from the Lord.', slot: 'morning' },
]

export const bedtimeVerses: BibleVerse[] = [
  { id: 'b1', reference: 'Psalm 4:8', text: 'In peace I will both lie down and sleep; for you alone, O Lord, make me dwell in safety.', slot: 'bedtime' },
  { id: 'b2', reference: 'Proverbs 3:24', text: 'If you lie down, you will not be afraid; when you lie down, your sleep will be sweet.', slot: 'bedtime' },
  { id: 'b3', reference: 'Matthew 11:28', text: 'Come to me, all who labor and are heavy laden, and I will give you rest.', slot: 'bedtime' },
  { id: 'b4', reference: 'Psalm 127:2', text: 'It is in vain that you rise up early and go late to rest, eating the bread of anxious toil; for he gives to his beloved sleep.', slot: 'bedtime' },
  { id: 'b5', reference: 'Philippians 4:6-7', text: 'Do not be anxious about anything... and the peace of God, which surpasses all understanding, will guard your hearts and your minds.', slot: 'bedtime' },
  { id: 'b6', reference: 'Psalm 91:1', text: 'He who dwells in the shelter of the Most High will abide in the shadow of the Almighty.', slot: 'bedtime' },
  { id: 'b7', reference: 'Psalm 16:7', text: 'I bless the Lord who gives me counsel; in the night also my heart instructs me.', slot: 'bedtime' },
  { id: 'b8', reference: 'John 14:27', text: 'Peace I leave with you; my peace I give to you. Not as the world gives do I give to you.', slot: 'bedtime' },
  { id: 'b9', reference: 'Psalm 29:11', text: 'May the Lord give strength to his people! May the Lord bless his people with peace!', slot: 'bedtime' },
  { id: 'b10', reference: 'Isaiah 26:3', text: 'You keep him in perfect peace whose mind is stayed on you, because he trusts in you.', slot: 'bedtime' },
  { id: 'b11', reference: 'Psalm 139:11-12', text: 'Even the darkness is not dark to you; the night is bright as the day.', slot: 'bedtime' },
  { id: 'b12', reference: '1 Peter 5:7', text: 'Casting all your anxieties on him, because he cares for you.', slot: 'bedtime' },
  { id: 'b13', reference: 'Psalm 63:6', text: 'When I remember you upon my bed, and meditate on you in the watches of the night.', slot: 'bedtime' },
  { id: 'b14', reference: 'Psalm 116:7', text: 'Return, O my soul, to your rest; for the Lord has dealt bountifully with you.', slot: 'bedtime' },
  { id: 'b15', reference: 'Psalm 3:5', text: 'I lay down and slept; I woke again, for the Lord sustained me.', slot: 'bedtime' },
  { id: 'b16', reference: 'Romans 15:13', text: 'May the God of hope fill you with all joy and peace in believing.', slot: 'bedtime' },
  { id: 'b17', reference: 'Psalm 62:5', text: 'For God alone, O my soul, wait in silence, for my hope is from him.', slot: 'bedtime' },
  { id: 'b18', reference: 'Exodus 33:14', text: 'My presence will go with you, and I will give you rest.', slot: 'bedtime' },
  { id: 'b19', reference: 'Psalm 121:3-4', text: 'He who keeps you will not slumber. Behold, he who keeps Israel will neither slumber nor sleep.', slot: 'bedtime' },
  { id: 'b20', reference: 'Numbers 6:24-26', text: 'The Lord bless you and keep you; the Lord make his face to shine upon you and give you peace.', slot: 'bedtime' },
  { id: 'b21', reference: '2 Thessalonians 3:16', text: 'Now may the Lord of peace himself give you peace at all times in every way.', slot: 'bedtime' },
]

export function getVerseById(id: string): BibleVerse | undefined {
  return [...morningVerses, ...bedtimeVerses].find((v) => v.id === id)
}
