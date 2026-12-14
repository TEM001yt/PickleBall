import { useLayoutEffect, useRef, useState } from "react";

/**
 * SVG overlay for continuous fork connectors between bracket rounds.
 * Measures match card positions at render time and draws precise connector paths.
 */
export default function BracketConnectors({
  semiFinalTopRef,
  semiFinalBottomRef,
  finalRef,
  isDoubles = true,
  winnerTopTop,      // winner of top semi-final: 'top' | 'bottom' | null
  winnerTopBottom,   // winner of bottom semi-final: 'top' | 'bottom' | null
}) {
  const [paths, setPaths] = useState(null);

  useLayoutEffect(() => {
    const measureAndDraw = () => {
      const topCard = semiFinalTopRef?.current;
      const bottomCard = semiFinalBottomRef?.current;
      const finalCard = finalRef?.current;

      if (!topCard || !bottomCard || !finalCard) {
        setPaths(null);
        return;
      }

      const container = topCard.closest(".tournament-bracket-rounds");
      if (!container) {
        setPaths(null);
        return;
      }

      const containerRect = container.getBoundingClientRect();

      // Helper: get winning row center within a match's .bracket-match-content
      const getWinningRowCenter = (matchArticle, winnerFromTop) => {
        const content = matchArticle.querySelector(".bracket-match-content");
        if (!content) return null;

        const contentRect = content.getBoundingClientRect();
        const headerH = 20;
        const rowH = 36;
        const rowGap = 6;

        // Winning row midpoint relative to content top
        const winnerY = winnerFromTop
          ? headerH + rowGap + rowH / 2  // top row center
          : headerH + rowGap + rowH + rowGap + rowH / 2; // bottom row center

        // Right edge of content box in container coordinates
        const x = contentRect.right - containerRect.left;
        const y = contentRect.top - containerRect.top + winnerY;

        return { x, y };
      };

      // Determine winner for each semi-final
      const topWinner = winnerTopTop;
      const bottomWinner = winnerTopBottom;

      const topCenter = getWinningRowCenter(topCard, topWinner === "top");
      const bottomCenter = getWinningRowCenter(bottomCard, bottomWinner === "top");

      if (!topCenter || !bottomCenter) {
        setPaths(null);
        return;
      }

      // Final card left edge, vertical center
      const finalContent = finalCard.querySelector(".bracket-match-content");
      if (!finalContent) {
        setPaths(null);
        return;
      }

      const finalRect = finalContent.getBoundingClientRect();
      const finalX = finalRect.left - containerRect.left;
      const finalY = finalRect.top - containerRect.top + finalRect.height / 2;

      // midX = halfway between semi-final right edges and final left edge
      const midX = (Math.max(topCenter.x, bottomCenter.x) + finalX) / 2;
      // midY = vertical midpoint between the two semi-final winning rows
      const midY = (topCenter.y + bottomCenter.y) / 2;

      // Stroke colors based on winner state
      const topColor = topWinner ? "#15803d" : "#cbd5e1";
      const bottomColor = bottomWinner ? "#15803d" : "#cbd5e1";
      const bridgeColor = (topWinner || bottomWinner) ? "#15803d" : "#cbd5e1";

      // Build SVG path strings
      // Top branch: topCenter.x, topCenter.y → midX, topCenter.y → midX, midY
      const topPath = `M ${topCenter.x} ${topCenter.y} H ${midX} V ${midY}`;
      // Bottom branch: bottomCenter.x, bottomCenter.y → midX, bottomCenter.y → midX, midY
      const bottomPath = `M ${bottomCenter.x} ${bottomCenter.y} H ${midX} V ${midY}`;
      // Bridge: midX, midY → finalX, midY
      const bridgePath = `M ${midX} ${midY} H ${finalX}`;

      setPaths({ topPath, bottomPath, bridgePath, topColor, bottomColor, bridgeColor });
    };

    measureAndDraw();

    // Re-measure on resize
    const observer = new ResizeObserver(measureAndDraw);
    const container = semiFinalTopRef?.current?.closest(".tournament-bracket-rounds");
    if (container) observer.observe(container);

    // Also re-measure on window resize
    window.addEventListener("resize", measureAndDraw);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measureAndDraw);
    };
  }, [semiFinalTopRef, semiFinalBottomRef, finalRef, winnerTopTop, winnerTopBottom]);

  if (!paths) return null;

  return (
    <div className="bracket-connectors-container" aria-hidden="true">
      <svg
        width="100%"
        height="100%"
        style={{ overflow: "visible" }}
        preserveAspectRatio="none"
      >
        <path
          d={paths.topPath}
          stroke={paths.topColor}
          strokeWidth="1.75"
          fill="none"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d={paths.bottomPath}
          stroke={paths.bottomColor}
          strokeWidth="1.75"
          fill="none"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d={paths.bridgePath}
          stroke={paths.bridgeColor}
          strokeWidth="1.75"
          fill="none"
          strokeLinecap="square"
        />
      </svg>
    </div>
  );
}