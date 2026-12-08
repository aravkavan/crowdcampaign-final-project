// The idea map inside step 3: redraws when ideas are added here, and every 10 seconds
// (people's ideas can arrive at any time) while it is open.
import { PageLoader } from '../../components/ui.jsx';
import IdeaMap from './IdeaMap.jsx';
import { useInsights } from './viz.js';

export default function LiveIdeaMap({ campaignId, refreshKey }) {
  const { data, error } = useInsights(campaignId, { poll: 10_000, refreshKey });
  if (!data) return error ? <p className="muted small">The idea map couldn’t load: {error}</p> : <PageLoader label="Drawing the idea map" />;
  return <IdeaMap themes={data.themes} dots={data.dots} compact />;
}
