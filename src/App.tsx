import { useRoute } from './lib/router';
import { AdminView } from './pages/AdminView';
import { Frontpage } from './pages/Frontpage';
import { MemberView } from './pages/MemberView';

export function App() {
  const route = useRoute();

  if (route.page === 'join') {
    return <MemberView code={route.code} />;
  }

  if (route.page === 'admin') {
    return <AdminView code={route.code} keyFromUrl={route.keyFromUrl} />;
  }

  return <Frontpage />;
}

export default App;
