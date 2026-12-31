import { useEffect } from "react";
import { playTapSound } from "./utils/feedbackAudio";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider, getHomePathForRole, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import IdleTimeoutGuard from "./components/auth/IdleTimeoutGuard";

import LoginPage from "./Pages/Auth/LoginPage";
import PictureLogin from "./Pages/Auth/PictureLogin";
import StudentProfile from "./Pages/Profile/StudentProfile";
import TeacherDashboard from "./Pages/Teacher/TeacherDashboard";
import ManageQuestions from "./Pages/Teacher/ManageQuestions";
import AdminPanel from "./Pages/Admin/AdminPanel";

import StudentDashboard from "./Pages/StudentDashboard";
import Literacy from "./Pages/Learning/LiteracyPages";
import NumeracyPages from "./Pages/Learning/NumeracyPages";
import CognitivePages from "./Pages/Learning/CognitivePages";
import CommunicationPages from "./Pages/Learning/CommunicationPages";
import BasicLiving from "./Pages/Learning/BasicLiving";
import SocialPages from "./Pages/Learning/SocialPages";

// START - PART ZULAIKHA (MODULE 3: REWARDS PAGE IMPORT)
import RewardsPage from "./Pages/RewardsPage";
// END - PART ZULAIKHA (MODULE 3: REWARDS PAGE IMPORT)

// START - PART AMNY (MODULE 4: PROGRESS PAGE IMPORT)
import MyProgress from "./Pages/Progress/MyProgress";
// END - PART AMNY (MODULE 4: PROGRESS PAGE IMPORT)

import "./App.css";

function HomeRedirect() {
  const { isAuthenticated, role, loading } = useAuth();
  if (loading) {
    return (
      <div className="ppdk-loading-screen">
        <div className="ppdk-loading-card">Loading PPDK Learning World...</div>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomePathForRole(role)} replace />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>

        {/* START - PART ZULAIKHA (MODULE 3: GLOBAL CLICK SOUND) */}
        <GlobalClickSound />
        {/* END - PART ZULAIKHA (MODULE 3: GLOBAL CLICK SOUND) */}

        <IdleTimeoutGuard />

        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          {/* Public authentication routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/student" element={<PictureLogin />} />

          {/* Protected Student & Learning routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          {/* START - PART ZULAIKHA (MODULE 3: REWARDS PAGE ROUTE) */}
          <Route
            path="/rewards"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <RewardsPage />
              </ProtectedRoute>
            }
          />
          {/* END - PART ZULAIKHA (MODULE 3: REWARDS PAGE ROUTE) */}

          {/* START - PART AMNY (MODULE 4: PROGRESS PAGE ROUTE) */}
          <Route
            path="/progress"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <MyProgress />
              </ProtectedRoute>
            }
          />
          {/* END - PART AMNY (MODULE 4: PROGRESS PAGE ROUTE) */}


          <Route
            path="/literacy"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <Literacy />
              </ProtectedRoute>
            }
          />
          <Route
            path="/numeracy"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <NumeracyPages />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cognitive"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <CognitivePages />
              </ProtectedRoute>
            }
          />
          <Route
            path="/communication"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <CommunicationPages />
              </ProtectedRoute>
            }
          />
          <Route
            path="/basic-living"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <BasicLiving />
              </ProtectedRoute>
            }
          />
          <Route
            path="/social-skills"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <SocialPages />
              </ProtectedRoute>
            }
          />

          {/* Shared Profile & Accessibility Settings route */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <StudentProfile />
              </ProtectedRoute>
            }
          />

          {/* Role-restricted Teacher & Admin routes (RBAC) */}
          <Route
            path="/teacher"
            element={
              <ProtectedRoute allowedRoles={["teacher", "admin"]}>
                <TeacherDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/questions"
            element={
              <ProtectedRoute allowedRoles={["teacher", "admin"]}>
                <ManageQuestions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminPanel />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

function GlobalClickSound() {
  const { accessibilitySettings } = useAuth();

  useEffect(() => {
    const handleClick = (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      const clickable = target.closest(
        'button, a, [role="button"], [role="switch"], input[type="button"], input[type="submit"], summary'
      );

      if (!clickable) return;

      // Dashboard and Profile already have manual tap sounds.
      if (
        clickable.closest(
          ".profile-page, .student-dashboard"
        )
      ) {
        return;
      }

      if (clickable.disabled || clickable.getAttribute("aria-disabled") === "true") {
        return;
      }

      playTapSound(Boolean(accessibilitySettings?.audioCues));
    };

    document.addEventListener("click", handleClick);

    return () => {
      document.removeEventListener("click", handleClick);
    };
  }, [accessibilitySettings?.audioCues]);

  return null;
}

export default App;
