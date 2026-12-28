const Skeleton = () => null;

Skeleton.styles = `
  .skeleton-card {
    background: var(--bg-card);
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    overflow: hidden;
    animation: pulse 1.5s ease-in-out infinite;
  }
  .skeleton-row {
    height: 16px;
    background: var(--bg-card);
    border-radius: 8px;
    margin-bottom: 8px;
  }
  .skeleton-row-first { width: 70%; }
  .skeleton-row-mid { width: 50%; }
  .skeleton-row-last { width: 30%; }
  @keyframes pulse {
    0% { opacity: 1; }
    50% { opacity: 0.5; }
    100% { opacity: 1; }
  }
`;

export default Skeleton;