// Trust score (High / Medium / Low) and the audience result for one Top 10 idea.
export function TrustTag({ trust }) {
  if (!trust?.level) return null;
  return (
    <span className={`trust trust-${trust.level}`} title={trust.reasons.join(' ')}>
      Trust: {trust.label}
    </span>
  );
}

export function AudienceTag({ audience }) {
  if (!audience) return null;
  const liked = audience.share + audience.click;
  return (
    <span className="audience-tag" title={`${audience.share} share, ${audience.click} click, ${audience.skip} skip`}>
      {liked}/{audience.size} like it
    </span>
  );
}

const WORD = { share: 'Share', click: 'Click', skip: 'Skip' };

// The open view: why the trust score is what it is, and what each audience member said.
export function AudienceDetails({ audience, trust }) {
  return (
    <div className="audience-details">
      {trust?.reasons?.length ? (
        <ul className="trust-reasons">
          {trust.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : null}
      {audience ? (
        <details className="more-ideas">
          <summary>
            What the audience said ({audience.share} share · {audience.click} click · {audience.skip} skip)
            {audience.method === 'offline' ? ' · offline estimate' : ''}
          </summary>
          <ul className="reaction-list">
            {audience.reactions.map((r) => (
              <li key={`${r.name}-${r.city}`} className="reaction">
                <span className={`reaction-kind reaction-${r.reaction}`}>{WORD[r.reaction]}</span>
                <span>
                  <b>{r.name}, {r.age}, {r.city}:</b> {r.why}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
