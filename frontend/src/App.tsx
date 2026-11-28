import { lazy, Suspense } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { RequireAccount } from "./components/account/RequireAccount";
import { AppShell } from "./components/layout/AppShell";
import { SiteLayout } from "./components/site/SiteLayout";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { PageLoading } from "./components/ui/PageLoading";
import { EmptyState } from "./components/ui/States";
import { DocTitle, useDocTitle } from "./lib/useDocTitle";
import { useScrollToTop } from "./lib/useScrollToTop";
import { LandingPage } from "./pages/LandingPage";
import { AccountPage } from "./pages/account/AccountPage";
import { ResetHelpPage } from "./pages/account/ResetHelpPage";
import { SignInPage } from "./pages/account/SignInPage";
import { SignUpPage } from "./pages/account/SignUpPage";
import { AboutPage } from "./pages/site/AboutPage";
import { CookiesPage } from "./pages/site/CookiesPage";
import { CreditsPage } from "./pages/site/CreditsPage";
import { HowItWorksPage } from "./pages/site/HowItWorksPage";
import { PrivacyPage } from "./pages/site/PrivacyPage";
import { TermsPage } from "./pages/site/TermsPage";
import { TonightPage } from "./pages/TonightPage";

// The landing page (/) and Tonight, its main call to action, stay in the main bundle;
// other sections load on demand.
const ExplorePage = lazy(() => import("./pages/ExplorePage").then((m) => ({ default: m.ExplorePage })));
const VariableHunterPage = lazy(() => import("./pages/VariableHunterPage").then((m) => ({ default: m.VariableHunterPage })));
const StarPage = lazy(() => import("./pages/StarPage").then((m) => ({ default: m.StarPage })));
const AstroLogPage = lazy(() => import("./pages/AstroLogPage").then((m) => ({ default: m.AstroLogPage })));
const LibraryPage = lazy(() => import("./pages/LibraryPage").then((m) => ({ default: m.LibraryPage })));
const TargetLogPage = lazy(() => import("./pages/TargetLogPage").then((m) => ({ default: m.TargetLogPage })));
const AstroLogImportPage = lazy(() => import("./pages/AstroLogImportPage").then((m) => ({ default: m.AstroLogImportPage })));
const ProcessingCoachPage = lazy(() => import("./pages/ProcessingCoachPage").then((m) => ({ default: m.ProcessingCoachPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));

function NightRedirect() {
  const { sessionId } = useParams();
  return <Navigate to={`/astrolog/nights/${sessionId ?? ""}`} replace />;
}

function NotFoundPage() {
  useDocTitle("Page not found");
  return (
    <EmptyState title="Page not found" action={<Link to="/tonight" className="btn btn-primary">Go to Tonight</Link>}>
      That address doesn’t match a page in AstroPlanner.
    </EmptyState>
  );
}

/** Every app page shares the shell (sidebar, header controls, tab bar); the landing page does not. */
function ShellLayout() {
  const loc = useLocation();
  useScrollToTop(); // without it, a page opened from far down another one starts at its bottom
  return (
    <AppShell>
      <ErrorBoundary resetKey={loc.pathname}>
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/cookies" element={<CookiesPage />} />
        <Route path="/credits" element={<CreditsPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/login" element={<SignInPage />} />
        <Route path="/login/reset-help" element={<ResetHelpPage />} />
        <Route path="/signup" element={<SignUpPage />} />
      </Route>
      <Route element={<ShellLayout />}>
        <Route path="/tonight" element={<TonightPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/variables" element={<VariableHunterPage />} />
        <Route path="/variables/:slug" element={<StarPage />} />
        <Route path="/research" element={<Navigate to="/variables" replace />} />
        {/* AstroLog and the Processing Coach hold a person's own data: signed out, the gate replaces them. */}
        <Route element={<RequireAccount />}>
          <Route path="/astrolog" element={<LibraryPage />} />
          <Route path="/astrolog/targets/:targetId" element={<TargetLogPage />} />
          <Route path="/astrolog/import" element={<AstroLogImportPage />} />
          <Route path="/astrolog/nights" element={<AstroLogPage />} />
          <Route path="/astrolog/nights/:sessionId" element={<AstroLogPage />} />
          <Route path="/astrolog/process/:captureSetId" element={<ProcessingCoachPage />} />
          <Route path="/astrolog/:sessionId" element={<NightRedirect />} />
        </Route>
        {/* Signed out, the Account page sends you to sign in and back (it is not the AstroLog gate). */}
        <Route path="/account" element={<AccountPage />} />
        <Route
          path="/settings"
          element={
            <>
              <DocTitle title="Settings" />
              <SettingsPage />
            </>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
