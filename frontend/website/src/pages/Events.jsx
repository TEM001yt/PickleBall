import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { apiRequest, getAssetUrl } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";
import "../styles/TournamentBracket.css";
import { getStoredUser, getToken } from "../utils/auth";
import { formatTime12h } from "../utils/timeFormat";

const entryName = entry => entry ? [entry.playerName, entry.partnerName].filter(Boolean).join(" & ") : "Waiting for winner";
const matchEntryName = (entry, match) => entry
  ? entryName(entry)
  : match.isBye ? "Bye" : match.roundNumber === 1 ? "" : "Waiting for winner";

// Scores are stored as one string ("11-6", or "11-8, 11-6" for multi-game).
// Display splits them per side: the top team gets the first number of each
// game on its own row, the bottom team gets the second.
const splitMatchScore = score => {
  const games = String(score || "")
    .split(",")
    .map(game => game.split("-").map(part => part.trim()))
    .filter(parts => parts.length === 2 && parts.every(part => /^\d+$/.test(part)));
  return games.length ? games : null;
};
const sideScore = (games, isTop) => games ? games.map(game => game[isTop ? 0 : 1]).join(", ") : "";
const eventDateLabel = event => event.startDate === event.endDate
  ? event.startDate
  : `${event.startDate} – ${event.endDate}`;
const divisionLabel = { male: "Men", female: "Women", mixed: "Mixed", open: "Open" };
const categoryFormat = category => category.genderDivision === "mixed" ? "duo" : category.format;
const formatLabel = { solo: "Singles", duo: "Doubles" };
const categoryLabel = category => `${category.name} (${divisionLabel[category.genderDivision]} · ${formatLabel[categoryFormat(category)]})`;
const sponsorAmount = amount => `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const roundLabel = (round, total) => {
  if (round === total) return "Final";
  if (round === total - 1) return "Semi-finals";
  if (round === total - 2) return "Quarter-finals";
  return `Round of ${2 ** (total - round + 1)}`;
};

export default function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [registeredEventIds, setRegisteredEventIds] = useState(new Set());
  const [registrationModalOpen, setRegistrationModalOpen] = useState(false);
  const [playerNames, setPlayerNames] = useState({});
  const [partnerNames, setPartnerNames] = useState({});
  const [categoryKeys, setCategoryKeys] = useState({});
  const [phones, setPhones] = useState({});
  const [partnerPhones, setPartnerPhones] = useState({});
  const [loadError, setLoadError] = useState("");
  const [registrationError, setRegistrationError] = useState("");
  const [registrationSuccess, setRegistrationSuccess] = useState({});
  const [registeringId, setRegisteringId] = useState("");
  const navigate = useNavigate();
  const token = getToken();
  const user = getStoredUser();

  const loadEvents = async () => {
    try {
      setLoading(true);
      const data = await apiRequest("/api/events");
      const loadedEvents = data.events || [];
      setEvents(loadedEvents);
      setSelectedEventId(current => loadedEvents.some(item => item._id === current) ? current : "");
      setLoading(false);
      if (token && user?.role === "player") {
        const entries = await apiRequest("/api/events/my-entries");
        setRegisteredEventIds(new Set(entries.eventIds || []));
      }
      setLoadError("");
    } catch (requestError) {
      setLoadError(requestError.message);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (!registrationModalOpen) return undefined;
    const closeOnEscape = event => {
      if (event.key === "Escape") setRegistrationModalOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [registrationModalOpen]);

  const register = async (event, formEvent) => {
    formEvent.preventDefault();
    setRegistrationError("");
    if (!token || user?.role !== "player") {
      navigate("/login");
      return;
    }

    setRegisteringId(event._id);
    try {
      const categoryKey = categoryKeys[event._id] || event.categories?.[0]?.key;
      const category = event.categories?.find(item => item.key === categoryKey);
      if (!category) throw new Error("Select a tournament category.");

      const phone = phones[event._id]?.replace(/\D/g, "") || user?.phone || "";
      if (phone.length !== 10) throw new Error("Enter a valid 10-digit phone number.");

      const partnerPhone = partnerPhones[event._id]?.replace(/\D/g, "") || "";
      if (partnerPhone && partnerPhone.length !== 10) throw new Error("Partner phone must be a valid 10-digit number.");

      const data = await apiRequest(`/api/events/${event._id}/register`, {
        method: "POST",
        body: JSON.stringify({
          playerName: playerNames[event._id] ?? user?.name ?? "",
          categoryKey,
          partnerName: categoryFormat(category) === "duo" ? partnerNames[event._id] || "" : "",
          phone,
          partnerPhone
        })
      });
      setRegistrationSuccess(current => ({ ...current, [event._id]: data.message }));
      setRegistrationModalOpen(false);
      setRegisteredEventIds(current => new Set([...current, event._id]));
      await loadEvents();
    } catch (requestError) {
      setRegistrationError(requestError.message);
    } finally {
      setRegisteringId("");
    }
  };

  const selectedEvent = events.find(item => item._id === selectedEventId);

  return (
    <main className="page-container">
      <span className="eyebrow">WHAT’S HAPPENING</span>
      <h1 className="page-title">EVENTS</h1>
      <p className="page-description">Select a tournament card to view its details and open the registration form.</p>
      <section className="events-listing">
      <FeedbackMessage>{loadError}</FeedbackMessage>
      {loading ? (
        <div className="event-pick-grid">
          {Array(3).fill(0).map((_, i) => (
            <article className="event-pick-card skeleton-card" key={i}>
              <span className="skeleton-card-image">
                <span className="skeleton-row skeleton-row-first" style={{ width: "90%" }} />
              </span>
              <button type="button" className="event-pick-card-select">
                <span className="event-pick-card-content">
                  <strong className="skeleton-row skeleton-row-first" style={{ width: "60%" }} />
                  <span className="skeleton-row skeleton-row-mid" style={{ width: "40%" }} />
                  <span className="skeleton-row skeleton-row-last" style={{ width: "30%" }} />
                </span>
              </button>
              <div className="event-pick-card-actions">
                <span className="skeleton-row skeleton-row-first" style={{ width: "50%" }} />
                <span className="skeleton-row skeleton-row-last" style={{ width: "30%" }} />
              </div>
            </article>
          ))}
        </div>
      ) : events.length === 0 ? (loadError ? null : <p>No upcoming events are scheduled.</p>) : (
        <>
          <div className="event-pick-grid">
            {events.map(item => {
              const isAtCapacity = Number(item.participantCount) >= Number(item.maxEntries);
              const categories = item.categories || [];
              return (
                <article className={`event-pick-card${selectedEventId === item._id ? " selected" : ""}`} key={item._id}>
                  {item.image ? (
                    <img src={getAssetUrl(item.image)} alt="" />
                  ) : (
                    <span className="event-pick-placeholder">Tournament</span>
                  )}
                  <button
                    type="button"
                    className="event-pick-card-select"
                    aria-pressed={selectedEventId === item._id}
                    onClick={() => {
                      setSelectedEventId(item._id);
                      setRegistrationError("");
                    }}
                  >
                    <span className="event-pick-card-content">
                      <strong>{item.title}</strong>
                      <span>{eventDateLabel(item)} · {formatTime12h(item.startTime || "09:00")}</span>
                      <span>{item.participantCount} / {item.maxEntries} entries</span>
                    </span>
                  </button>
                  <div className="event-pick-card-actions">
                    {isAtCapacity ? (
                      <span className="event-pick-full">Registration full</span>
                    ) : categories.length === 0 ? (
                      <span>Categories not configured</span>
                    ) : item.registrationOpen && token && user?.role === "player" ? (
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => {
                          setSelectedEventId(item._id);
                          setRegistrationError("");
                          setRegistrationModalOpen(true);
                        }}
                      >
                        Registration open
                      </button>
                    ) : item.registrationOpen ? (
                      <Link to="/login">Log in to register</Link>
                    ) : <span>Registration unavailable</span>}
                  </div>
                  {registrationSuccess[item._id] && (
                    <FeedbackMessage type="success">{registrationSuccess[item._id]}</FeedbackMessage>
                  )}
                </article>
              );
            })}
          </div>
          {selectedEvent ? (
            <div className="managed-card-list">
              {[selectedEvent].map(item => {
            const matches = item.matches || [];
            const categories = item.categories || [];
            const selectedCategory = categories.find(category => category.key === (categoryKeys[item._id] || categories[0]?.key));
            const brackets = categories.map(category => {
              const categoryMatches = matches.filter(match => match.division === category.key);
              const totalRounds = Math.max(0, ...categoryMatches.map(match => match.roundNumber));
              const championMatch = categoryMatches.find(match => match.roundNumber === totalRounds && match.winner);
              return {
                division: category.key,
                label: category.name,
                champion: championMatch ? entryName(championMatch.winner) : "",
                totalRounds,
                bracketSize: 2 ** totalRounds,
                rounds: Array.from({ length: totalRounds }, (_, index) =>
                  categoryMatches.filter(match => match.roundNumber === index + 1)
                )
              };
            }).filter(bracket => bracket.rounds.length > 0);
            const isRegistered = registeredEventIds.has(item._id);
            const isAtCapacity = Number(item.participantCount) >= Number(item.maxEntries);
            return (
              <article className="managed-card event-card" key={item._id}>
                {item.image ? (
                  <img className="event-card-image" src={getAssetUrl(item.image)} alt={`${item.title} tournament banner`} />
                ) : (
                  <div className="event-card-placeholder">Tournament banner not available</div>
                )}
                <div className="event-content">
                  <h2>{item.title}</h2>
                  <p>{eventDateLabel(item)} · {formatTime12h(item.startTime || "09:00")}</p>
                  <p>{item.details}</p>
                  {item.sponsors?.length > 0 && (
                    <div className="event-sponsors">
                      <h3>Sponsors</h3>
                      <ul>
                        {item.sponsors.map(sponsor => (
                          <li key={sponsor.name}>
                            <strong>{sponsor.name}</strong>
                            <span>{sponsorAmount(sponsor.contributionAmount)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p>{item.participantCount} / {item.maxEntries} entries registered</p>
                  <p className="event-category-counts">
                    {(item.categories || []).filter(category => category.participantCount > 0)
                      .map(category => `${category.name}: ${category.participantCount}`).join(" · ") || "No participants yet"}
                  </p>
                  <span className="event-badge">Courts reserved</span>

                  {isRegistered ? (
                    <p className="registration-status">You are registered for this tournament.</p>
                  ) : isAtCapacity ? (
                    <p className="registration-status">Registration is full.</p>
                  ) : categories.length === 0 ? (
                    <p className="registration-status">Registration will open when tournament categories are configured.</p>
                  ) : item.registrationOpen ? (
                    token && user?.role === "player" ? (
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => {
                          setRegistrationError("");
                          setRegistrationModalOpen(true);
                        }}
                      >
                        Registration open
                      </button>
                    ) : <p><Link to="/login">Log in as a player to register</Link></p>
                  ) : <p className="registration-status">Registration is closed.</p>}

                  {brackets.length > 0 && (
                    <div className="public-bracket">
                      <h3>Tournament brackets</h3>
                      {brackets.map(bracket => {
                        const bracketDiv = bracket.division;
                        const totalRounds = bracket.totalRounds;

                        return (
                          <section className="division-bracket" key={bracketDiv}>
                            <h4>{bracket.label}{bracket.champion && (
                              <span className="champion-badge">🏆 Champion: {bracket.champion}</span>
                            )}</h4>
                            <div className="tournament-rounds tournament-bracket-rounds">
                              {bracket.rounds.map((roundMatches, roundIndex) => (
                                <section className="tournament-round" key={roundIndex}>
                                  <h4>{roundLabel(roundIndex + 1, totalRounds)}</h4>
                                  <div className="tournament-round-grid" style={{ "--bracket-size": bracket.bracketSize }}>
                                    {roundMatches.map(match => {
                                      const winnerId = match.winner?._id;
                                      const isFinalRound = roundIndex + 1 === totalRounds;
                                      const matchLabel = isFinalRound ? "Final" : `Match ${match.matchNumber}`;
                                      const scoreGames = splitMatchScore(match.score);
                                      const matchRow = (entry, key, isTop) => {
                                        const isWinner = Boolean(entry && winnerId === entry._id);
                                        const isLoser = Boolean(entry && winnerId && !isWinner);
                                        const name = matchEntryName(entry, match);
                                        const points = entry ? sideScore(scoreGames, isTop) : "";
                                        if (!name) return null;
                                        return (
                                          <div className={`match-competitor${isWinner ? " winner-selected" : ""}${isLoser ? " winner-lost" : ""}`} key={key}>
                                            <span className="match-competitor-name">{name}</span>
                                            {points ? <span className="match-score">{points}</span> : null}
                                            <strong>{isWinner ? isFinalRound ? "CHAMP" : "W" : isLoser ? "L" : ""}</strong>
                                          </div>
                                        );
                                      };
                                      const rowStart = (match.matchNumber - 1) * (2 ** (roundIndex + 1)) + 1;
                                      const rowSpan = 2 ** (roundIndex + 1);
                                      const hasWinner = Boolean(match.winner);
                                      const winnerFromTop = hasWinner && match.player1 && match.winner._id === match.player1._id;
                                      const winnerFromBottom = hasWinner && match.player2 && match.winner._id === match.player2._id;
                                      const isBye = match.isBye;
                                      // CSS fork connectors: outgoing stub when this match
                                      // feeds a next-round card, incoming fork when this
                                      // card is fed by two matches from the previous round.
                                      const hasNextRound = roundIndex + 1 < totalRounds;
                                      const hasFeeders = roundIndex > 0;
                                      const feederMatches = hasFeeders
                                        ? bracket.rounds[roundIndex - 1].filter(feeder => Math.ceil(feeder.matchNumber / 2) === match.matchNumber)
                                        : [];
                                      const hasFeederWinner = feederMatches.some(feeder => feeder.winner);

                                      return (
                                        <article
                                          className={`tournament-match bracket-match${hasNextRound ? " has-next" : ""}${hasFeeders ? " has-feeders" : ""}${hasWinner ? " has-winner" : ""}${hasFeederWinner ? " has-feeder-winner" : ""}`}
                                          key={match._id}
                                          aria-label={matchLabel}
                                          style={{ gridRow: `${rowStart} / span ${rowSpan}`, "--bracket-span": rowSpan }}
                                        >
                                          <div
                                            className={`bracket-match-content${hasWinner ? " has-winner" : ""}${winnerFromTop ? " winner-top" : ""}${winnerFromBottom ? " winner-bottom" : ""}${isBye ? " is-bye" : ""}`}
                                            style={{
                                              "--bracket-span": rowSpan,
                                            }}
                                          >
                                            <div className="match-header-row">
                                              <span className="match-header">{matchLabel}</span>
                                              <span className={`match-status ${match.winner ? "completed" : (match.player1 && match.player2 && !match.isBye ? "ongoing" : "pending")}`}>
                                                {match.winner ? "Completed" : (match.player1 && match.player2 && !match.isBye ? "Ongoing" : "Pending")}
                                              </span>
                                            </div>
                                            {matchRow(match.player1, "player1", true)}
                                            {matchRow(match.player2, "player2", false)}
                                          </div>
                                        </article>
                                      );
                                    })}
                                  </div>
                                </section>
                              ))}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  )}
                </div>
                {registrationModalOpen && item._id === selectedEventId && (
                  createPortal(
                  <div className="registration-modal-backdrop">
                    <section
                      className="registration-modal"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="registration-modal-title"
                    >
                      <button
                        type="button"
                        className="registration-modal-close"
                        aria-label="Close registration form"
                        onClick={() => setRegistrationModalOpen(false)}
                      >
                        <X size={20} />
                      </button>
                      <h2 id="registration-modal-title">Register for {item.title}</h2>
                      <p>{eventDateLabel(item)} · {formatTime12h(item.startTime || "09:00")} · {item.participantCount} / {item.maxEntries} entries</p>
                      <FeedbackMessage>{registrationError}</FeedbackMessage>
                      <form className="event-register-form registration-modal-form" onSubmit={formEvent => register(item, formEvent)}>
                        <label>
                          Player name
                          <input
                            className="booking-input"
                            value={playerNames[item._id] ?? user?.name ?? ""}
                            onChange={formEvent => setPlayerNames({ ...playerNames, [item._id]: formEvent.target.value })}
                            maxLength="120"
                            autoFocus
                            required
                          />
                        </label>
                        <label>
                          Category
                          <select
                            className="booking-input"
                            value={categoryKeys[item._id] || categories[0]?.key || ""}
                            onChange={formEvent => setCategoryKeys({ ...categoryKeys, [item._id]: formEvent.target.value })}
                            required
                          >
                            {categories.map(category => (
                              <option key={category.key} value={category.key}>{categoryLabel(category)}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Division
                          <input
                            className="booking-input"
                            value={selectedCategory ? divisionLabel[selectedCategory.genderDivision] : ""}
                            readOnly
                          />
                        </label>
                        <label>
                          Format
                          <input
                            className="booking-input"
                            value={selectedCategory ? formatLabel[categoryFormat(selectedCategory)] : ""}
                            readOnly
                          />
                        </label>
                        {selectedCategory && categoryFormat(selectedCategory) === "duo" && (
                          <label>
                            Doubles player 2 name
                            <input
                              className="booking-input"
                              value={partnerNames[item._id] || ""}
                              onChange={formEvent => setPartnerNames({ ...partnerNames, [item._id]: formEvent.target.value })}
                              required
                            />
                          </label>
                        )}
                        <label>
                          Phone number (10 digits, required)
                          <input
                            className="booking-input"
                            type="tel"
                            placeholder="e.g. 9876543210"
                            value={phones[item._id] || user?.phone || ""}
                            onChange={formEvent => setPhones({ ...phones, [item._id]: formEvent.target.value.replace(/\D/g, "").slice(0, 10) })}
                            required
                          />
                        </label>
                        {selectedCategory && categoryFormat(selectedCategory) === "duo" && (
                          <label>
                            Partner phone number (10 digits, optional)
                            <input
                              className="booking-input"
                              type="tel"
                              placeholder="e.g. 9876543210"
                              value={partnerPhones[item._id] || ""}
                              onChange={formEvent => setPartnerPhones({ ...partnerPhones, [item._id]: formEvent.target.value.replace(/\D/g, "").slice(0, 10) })}
                            />
                          </label>
                        )}
                        <div className="registration-modal-actions">
                          <button type="button" className="table-action" onClick={() => setRegistrationModalOpen(false)}>
                            Cancel
                          </button>
                          <button className="primary-button" disabled={registeringId === item._id}>
                            {registeringId === item._id ? "Registering..." : "Register"}
                          </button>
                        </div>
                      </form>
                    </section>
                  </div>,
                  document.body
                  )
                )}
              </article>
            );
              })}
            </div>
          ) : <p className="registration-status">Choose a tournament card above to view details and register.</p>}
        </>
      )}
      </section>
    </main>
  );
}
