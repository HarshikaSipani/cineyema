import { ViewportHUD } from './components/ViewportHUD';
import { Scene } from './three/Scene';

export function App() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#080a10] text-[#f4f1ec]">
      {/* 100% Pure Full-Screen Interactive 3D Concert Venue */}
      <main className="relative h-full w-full overflow-hidden">
        <Scene />
        <ViewportHUD />
      </main>
    </div>
  );
}

export default App;
