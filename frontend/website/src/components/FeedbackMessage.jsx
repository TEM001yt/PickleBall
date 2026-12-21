export default function FeedbackMessage({ children, type = "error" }) {
  if (!children) return null;

  const isSuccess = type === "success";
  return (
    <p
      className={isSuccess ? "success-message" : "error-message"}
      role={isSuccess ? "status" : "alert"}
    >
      {children}
    </p>
  );
}
