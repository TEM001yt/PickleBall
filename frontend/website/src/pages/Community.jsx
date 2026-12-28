import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";

export default function Community() {
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    apiRequest("/api/communities")
      .then(data => {
        setCommunities(data.communities || []);
        setLoading(false);
      })
      .catch(requestError => {
        setError(requestError.message);
        setLoading(false);
      });
  }, []);

  return (
    <main className="page-container">
      <span className="eyebrow">STAY IN THE GAME</span>
      <h1 className="page-title">JOIN OUR COMMUNITY</h1>
      <p className="page-description">Follow court updates, meet players, and hear about upcoming tournaments.</p>
      <section className="community-listing">
        <FeedbackMessage>{error}</FeedbackMessage>
        {loading ? (
          <div className="managed-card-list">
            {Array(3).fill(0).map((_, i) => (
              <article className="managed-card event-card skeleton-card" key={i}>
                <div className="skeleton-row-first" />
                <div className="skeleton-row-mid" />
                <div className="skeleton-row-last" />
              </article>
            ))}
          </div>
        ) : communities.length === 0 && !error ? (
          <p>No community links are available yet.</p>
        ) : (
          <div className="managed-card-list">
            {communities.map(item => (
              <article className="managed-card event-card" key={item._id}>
                <div>
                  <h2>{item.name}</h2>
                  <p>{item.details}</p>
                  <div className="community-links">
                    {item.whatsappUrl && <a href={item.whatsappUrl} target="_blank" rel="noreferrer">Join on WhatsApp</a>}
                    {item.instagramUrl && <a href={item.instagramUrl} target="_blank" rel="noreferrer">Follow on Instagram</a>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
