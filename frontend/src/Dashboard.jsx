
import { useEffect, useState } from "react";
import { getMyProfile } from "./api";

function Dashboard({ token, onLogout }) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await getMyProfile(token);
        setProfile(data);
      } catch (err) {
        setError(err.message);
        onLogout();
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [token, onLogout]);

  if (loading) return <p>Loading your profile...</p>;

  if (error) return <p>{error}</p>;

  return (
    <main style={{ padding: "32px" }}>
      <h1>Welcome to Smart AI, {profile?.full_name}!</h1>
      <p>You are successfully logged in.</p>

      <h3>Your profile</h3>
      <p><strong>Email:</strong> {profile?.email}</p>
      <p><strong>Phone:</strong> {profile?.phone || "Not provided"}</p>

      <button onClick={onLogout}>Log out</button>
    </main>
  );
}

export default Dashboard;
