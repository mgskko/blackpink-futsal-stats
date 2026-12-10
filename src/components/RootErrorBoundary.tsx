import { Component, type ErrorInfo, type ReactNode } from "react";

declare global {
  interface Window {
    __bfcReset?: () => void;
  }
}

/**
 * Last line of defence around the whole app (providers, tab bar, page stage). Without it an error
 * outside a page unmounts everything and leaves a black screen; here the member sees what happened
 * and can reload or reset the app's caches (sign-in is kept).
 */
export default class RootErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[RootErrorBoundary]", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const btn = "mx-auto block w-60 rounded-full py-3 text-[15px] font-bold";
    return (
      <div className="fixed inset-0 z-[99999] flex flex-col justify-center gap-3 bg-[#08080d] px-6 text-center text-[#f5f5f7]">
        <div className="text-4xl">⚽</div>
        <div className="text-[19px] font-extrabold">앱에 문제가 생겼어요</div>
        <div className="text-[13px] opacity-70">다시 시도해도 안 되면 앱 초기화를 눌러주세요 (로그인은 유지돼요)</div>
        <pre className="mx-auto max-w-full whitespace-pre-wrap text-left text-[11px] opacity-55">{String(error.message || error).slice(0, 300)}</pre>
        <button className={`${btn} bg-[#ff5160] text-white`} onClick={() => window.location.reload()}>
          다시 시도
        </button>
        <button className={`${btn} bg-[#26262e]`} onClick={() => (window.__bfcReset ? window.__bfcReset() : window.location.reload())}>
          앱 초기화 후 다시 시작
        </button>
      </div>
    );
  }
}
