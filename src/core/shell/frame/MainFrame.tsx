// The signed-in app: routes, the tab bar, the connection strip and the background watchers.
import { useMemo, useRef } from 'react';
import { Redirect, Route, Switch, useLocation } from 'wouter';
import { useKeyboardInset } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { useFeatures } from '@/core/registry';
import { useInbox } from '@/core/services';
import { badgesByCategory } from '../logic/inbox';
import { showsTabBar, tabForPath } from '../logic/places';
import { FeatureHost, NotFoundScreen } from '../host/FeatureHost';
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

export function MainFrame() {
  const [path] = useLocation();
  const { features } = useFeatures();
  const inbox = useInbox();
  const reduced = useReducedMotion();
  const keyboard = useKeyboardInset();
  const mainRef = useRef<HTMLElement>(null);
  useScrollRestoration(mainRef, path);

  const badges = useMemo(
    () => badgesByCategory(new Map(Object.entries(inbox.unreadByFeature)), features),
    [inbox.unreadByFeature, features],
  );
  const tabs = showsTabBar(path) && keyboard === 0;

  return (
    <div className="flex h-full flex-col">
      <main ref={mainRef} className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <ErrorBoundary resetKey={path} fallback={(error, reset) => <CrashFallback error={error} onRetry={reset} />}>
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
          </ErrorBoundary>
        </div>
        <UpdatePrompt />
      </main>
      <ConnectionBanner bottomInset={!tabs} />
      {tabs && <TabBar active={tabForPath(path, features)} badges={badges} onReselect={() => scrollToTop(mainRef.current, !reduced)} />}
      <Watchers />
    </div>
  );
}
