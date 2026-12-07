import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthSession } from "../useAuthSession";

export default function FormularAdoptie() {
  const navigate = useNavigate();
  const { user } = useAuthSession();

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  if (!user) {
    return null;
  }

  return (
    <div>
      {/* Formularul de adopție (vizibil doar pentru utilizatorii logați) */}
    </div>
  );
}