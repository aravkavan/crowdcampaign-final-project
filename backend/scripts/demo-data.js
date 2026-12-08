// Demo accounts and campaigns for `npm run seed` and `npm run fresh-demo`.
// Every demo account uses DEMO_PASSWORD; they exist only in the throwaway course database.
//
// 25 campaigns for real, well-known US brands, used only as demo examples (the app is not
// affiliated with any of them). Everything is short and plain: no made-up budgets, numbers or
// facts. 22 campaigns are closed with 25 ideas each, ready to score; 3 were just posted.
// 3 owner accounts run all 25 campaigns.
import { BLUEPEAK } from './demo/bluepeak.js';
import { HARBOR } from './demo/harbor.js';
import { NORTHSTAR } from './demo/northstar.js';

export const DEMO_PASSWORD = 'DemoPass2026!';

// The 3 owners (they run the campaigns; their username shows next to each brand).
export const DEMO_OWNERS = ['northstar_marketing', 'harbor_media', 'bluepeak_agency'].map((username) => ({
  username,
  email: `${username}@demo.example`,
}));

// The 25 people who send ideas (one idea each per campaign, as the app allows).
export const DEMO_PEOPLE = [
  'maya_makes', 'jordan_creates', 'priya_growth', 'leo_launches', 'sam_tells_stories', 'ava_ads',
  'noah_hustles', 'zoe_goes_viral', 'ethan_brands', 'lily_loops', 'omar_outdoor', 'kai_on_campus', 'riley_random',
  'mia_sketches', 'lucas_plans', 'chloe_writes', 'dev_builds', 'grace_shares', 'mateo_dreams', 'hana_draws',
  'ivan_ideas', 'nora_notes', 'ben_brainstorms', 'emma_explores', 'kofi_creates',
].map((username) => ({ username, email: `${username}@demo.example` }));

// Optional "about you" for the demo people (age group, country). Made up, like the people.
export const DEMO_PROFILES = {
  maya_makes: ['25-34', 'USA'], jordan_creates: ['18-24', 'USA'], priya_growth: ['25-34', 'India'],
  leo_launches: ['35-44', 'Spain'], sam_tells_stories: ['45-54', 'UK'], ava_ads: ['25-34', 'Canada'],
  noah_hustles: ['18-24', 'USA'], zoe_goes_viral: ['18-24', 'Australia'], ethan_brands: ['35-44', 'USA'],
  lily_loops: ['25-34', 'Spain'], omar_outdoor: ['45-54', 'Morocco'], kai_on_campus: ['18-24', 'Japan'],
  riley_random: ['55-64', 'Ireland'], mia_sketches: ['18-24', 'USA'], lucas_plans: ['35-44', 'Brazil'],
  chloe_writes: ['25-34', 'USA'], dev_builds: ['18-24', 'India'], grace_shares: ['45-54', 'USA'],
  mateo_dreams: ['25-34', 'Mexico'], hana_draws: ['18-24', 'South Korea'], ivan_ideas: ['35-44', 'Poland'],
  nora_notes: ['55-64', 'USA'], ben_brainstorms: ['25-34', 'USA'], emma_explores: ['18-24', 'UK'],
  kofi_creates: ['25-34', 'Ghana'],
};

// Each: owner, brand, title, brief, prize, daysLeft (negative = closed that many days ago),
// context (typed by the owner), card (the brand card, typed by the owner), ideas [title, text].
export const DEMO_CAMPAIGNS = [...NORTHSTAR, ...HARBOR, ...BLUEPEAK];
