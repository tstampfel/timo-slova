import { useRouter } from 'expo-router';

import { MachineScreen } from '../src/machine/MachineScreen';

/** Timo's machine, opened from its card on the numbers map. */
export default function MachineRoute() {
  const router = useRouter();
  return <MachineScreen onLeave={() => router.dismissTo('/numbers')} />;
}
