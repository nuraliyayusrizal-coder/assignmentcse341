
import "./StudentDashboard.css";
import maskot from "../assets/mascot.png";
import literacyIcon from "../assets/cate1.png";
import numeracyIcon from "../assets/cate2.png";
import cognitiveIcon from "../assets/cate3.png";
import communicationIcon from "../assets/cate4.png";
import basicLivingIcon from "../assets/cate5.png";
import socialSkillsIcon from "../assets/cate6.png";

function StudentDashboard() {

  const studentName = "Aliya";

  const categories = [
  { name: "Literacy", image: literacyIcon, color: "pink" },
  { name: "Numeracy", image: numeracyIcon, color: "blue" },
  { name: "Cognitive", image: cognitiveIcon, color: "purple" },
  { name: "Communication", image: communicationIcon, color: "green" },
  { name: "Basic Living", image: basicLivingIcon, color: "yellow" },
  { name: "Social Skills", image: socialSkillsIcon, color: "orange" },
];

  return (
    <div className="dashboard">

      <header className="navbar">
        <h2> PPDK Learning World</h2>
        <div className="profile">My Profile</div>
      </header>

      <section className="welcome">
        <div>
          <h1>Hello, {studentName} !</h1>
          <h2>Let's Learn & Play!</h2>
          <p>Are you ready for adventure?</p>
        </div>
       <div className="mascot-container">
  <img src={maskot} alt="Welcome Buddy" />
</div>
      </section>

      <section className="learning-section">
        <h2>Choose Your Adventure! 🎨</h2>
        <p>What would you like to learn today?</p>

        <div className="category-grid">
          {categories.map((category) => (
            <button
              className={`category-card ${category.color}`}
              key={category.name}
            >
              <img
            src={category.image}
            alt={category.name}
            className="category-image"
/>
              <h3>{category.name}</h3>
              <span>Let's explore! ✨</span>
            </button>
          ))}
        </div>
      </section>

    

    </div>
  );
}

export default StudentDashboard;
