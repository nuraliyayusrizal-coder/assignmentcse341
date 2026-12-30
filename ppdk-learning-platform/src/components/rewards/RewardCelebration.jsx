// START - PART ZULAIKHA (MODULE 3: REWARD CELEBRATION)
// Reward celebration component
import "./RewardCelebration.css";

// Displays the earned stars and total accumulated stars.
function RewardCelebration({ stars, totalStars }) {
  return (
    <div className="reward-celebration">
      {/* Decorative floating stars */}
      <div className="reward-floating-stars" aria-hidden="true">
        <span>✨</span>
        <span>⭐</span>
        <span>✨</span>
        <span>⭐</span>
        <span>✨</span>
      </div>

      {/* Display earned stars */}
      <div className="reward-earned-stars">
        {Array.from({ length: stars }, (_, index) => (
          <span key={index}>⭐</span>
        ))}
      </div>

      <h2>You Earned {stars} Stars!</h2>

      <p className="reward-total-stars">
        <span className="reward-trophy">🏆</span>
        Total Stars: <strong>{totalStars}</strong>
      </p>

      <p className="reward-encouragement">
        Amazing work! Keep learning!
      </p>
    </div>
  );
}

export default RewardCelebration;
// END - PART ZULAIKHA (MODULE 3: REWARD CELEBRATION)
