"use client";

import { useEffect, useState } from "react";

export function StudioDisplay() {
  const [fullscreen, setFullscreen] = useState(false);
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    const update = () => { setFullscreen(Boolean(document.fullscreenElement)); window.dispatchEvent(new Event('resize')); };
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  return <>
    <button className="studio-button" onClick={async () => {
      if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return; }
      if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
        try { await document.documentElement.requestFullscreen(); return; } catch { /* Show iPad installation guide. */ }
      }
      setGuide(true);
    }}>{fullscreen ? '전체화면 종료' : '전체화면'}</button>
    <button className="studio-button" onClick={() => setGuide(true)}>홈 화면 앱</button>
    {guide ? <div role="dialog" aria-modal="true" aria-label="아이패드 전체화면 안내" className="studio-surface fixed inset-x-3 top-16 z-[100] mx-auto max-w-md space-y-3 rounded-xl border bg-white p-5 text-sm leading-7 shadow-xl">
      <div className="flex items-center justify-between"><h2 className="font-semibold">주소창 없이 필기하기</h2><button className="studio-button" onClick={() => setGuide(false)}>닫기</button></div>
      <p>아이패드에서는 Safari로 작업실을 열고, 공유 → 홈 화면에 추가를 누르세요. ‘웹 앱으로 열기’ 항목이 있으면 켜두세요.</p>
      <p>추가한 ‘IMJW 작업실’ 아이콘으로 열면 브라우저 탭과 주소창 없이 사용할 수 있습니다. 앱에서 처음 한 번은 다시 로그인해야 할 수 있습니다.</p>
      <p>기존 브라우저에서 저장하지 않은 그림은 먼저 저장하세요. 홈 화면 앱은 별도 화면으로 열립니다.</p>
      <a className="underline" href="https://support.apple.com/guide/ipad/ipad8f1f7a29/ipados" target="_blank" rel="noreferrer">Apple 홈 화면 앱 안내 ↗</a>
    </div> : null}
  </>;
}
