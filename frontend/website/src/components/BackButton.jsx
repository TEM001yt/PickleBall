import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function BackButton() {
  const navigate = useNavigate();

  const handleClick = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <button className="back-button" onClick={handleClick} type="button">
      <ArrowLeft size={16} />
      <span>Back</span>
    </button>
  );
}