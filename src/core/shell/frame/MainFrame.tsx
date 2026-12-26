// The signed-in app: routes, the tab bar, the connection strip and the background watchers.
// Kits may claim any path outside /f/ through shell extensions (PLATFORM.md section 16); the built-in screens
// below answer everything else and stand in when a kit screen fails.
import { useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Redirect, Route, Switch, useLocation } from 'wouter';
import { useKeyboardInset } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { ShellBlocks, ShellRouteView, useFeatures, useShellRoute } from '@/core/registry';
import { useInbox } from '@/core/services';
import { badgesByCategory } from '../logic/inbox';
import { featureIdOf, showsTabBar, tabForPath } from '../logic/places';
import { FeatureHost, FeatureLoading, NotFoundScreen } from '../host/FeatureHost';
import { ErrorBoundary } from '../host/ErrorBoundary';
import { Home } from '../home/Home';
import { Hub } from '../hubs/Hub';
import { InboxScreen } from '../screens/Inbox';
import { ActivityScreen } from '../screens/Activity';
import { SettingsScreen } from '../screens/Settings';
import { ProfileScreen } from '../screens/Profile';
import { AboutScreen } from '../screens/About';
import { InviteScreen, LinkDeviceScreen } from '../onboarding/Invite';
import { AlreadyAboard } from '../onboarding/AlreadyAboard';
import { CrashFallback } from './CrashFallback';
import { ConnectionBanner } from './ConnectionBanner';
import { TabBar } from './TabBar';
import { UpdatePrompt } from './UpdatePrompt';
import { Watchers } from './Watchers';
import { scrollToTop, useScrollRestoration } from './scroll';

function BuiltInScreens() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/cove">{() => <Hub category="cove" />}</Route>
      <Route path="/together">{() => <Hub category="together" />}</Route>
      <Route path="/play">{() => <Hub category="play" />}</Route>
      <Route path="/adventure">{() => <Hub category="adventure" />}</Route>
      <Route path="/inbox" component={InboxScreen} />
      <Route path="/activity" component={ActivityScreen} />
      <Route path="/settings" component={SettingsScreen} />
      <Route path="/settings/profile" component={ProfileScreen} />
      <Route path="/settings/link-device" component={LinkDeviceScreen} />
      <Route path="/settings/about" component={AboutScreen} />
      <Route path="/invite" component={InviteScreen} />
      <Route path="/f/:id/*?">{(params) => <FeatureHost id={params.id} />}</Route>
      <Route path="/join/:code?">{() => <AlreadyAboard kind="join" />}</Route>
      <Route path="/link/:code?">{() => <AlreadyAboard kind="link" />}</Route>
      <Route path="/start/*?">{() => <Redirect to="/" replace />}</Route>
      <Route path="/welcome">{() => <Redirect to="/" replace />}</Route>
      <Route>{() => <NotFoundScreen />}</Route>
    </Switch>
  );
}

export function MainFrame() {
  const [path] = useLocation();
  const { features } = useFeatures();
  const inbox = useInbox();
  const reduced = useReducedMotion();
  const keyboard = useKeyboardInset();
  const screenRef = useRef<HTMLDivElement>(null);
  useScrollRestoration(screenRef, path);

  const badges = useMemo(
    () => badgesByCategory(new Map(Object.entries(inbox.unreadByFeature)), features),
    [inbox.unreadByFeature, features],
  );
  const { match } = useShellRoute(path);
  const tabs = keyboard === 0 && (match ? !match.route.fullscreen : showsTabBar(path));
  const builtIn = <BuiltInScreens />;
  // the screen says itself when the phone is offline
  const ownStrip = match ? match.route.showsConnection : features.find((f) => f.id === featureIdOf(path))?.showsConnection;

  return (
    <div className="flex h-full flex-col">
      {/* not a <main>: each Screen brings its own, and so does Home */}
      <div ref={screenRef} className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <ErrorBoundary resetKey={path} fallback={(error, reset) => <CrashFallback error={error} onRetry={reset} />}>
            {match ? <ShellRouteView match={match} fallback={<FeatureLoading back={!showsTabBar(path)} />} errorFallback={builtIn} /> : builtIn}
          </ErrorBoundary>
        </div>
        <UpdatePrompt />
      </div>
      {!ownStrip && <ConnectionBanner bottomInset={!tabs} />}
      {tabs && <TabBar active={match?.route.tab ?? tabForPath(path, features)} badges={badges} onReselect={() => scrollToTop(screenRef.current, !reduced)} />}
      <Watchers />
      {/* Beside #root, like every sheet: inside it, a kit's toast would lie under the sheet's dimmed background. */}
      {createPortal(<ShellBlocks slot="app.overlay" />, document.body)}
    </div>
  );
}
