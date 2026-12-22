// 게임 안 확인 창(§71): 브라우저 확인창(window.confirm) 대신 한지 팝업으로 묻는다.
// createConfirm({ root, text, ok, cancel }) → ask(message, okText?) : Promise<boolean>. okText를 주면 그때만 '네' 글자를 바꾼다
export function createConfirm({ root, text, ok, cancel }) {
  let done = null;
  let okBack = null;
  const close = (answer) => {
    if (!done) return;
    root.hidden = true;
    if (okBack !== null) { ok.textContent = okBack; okBack = null; }
    const d = done; done = null;
    d(answer);
  };
  ok.addEventListener('click', () => close(true));
  cancel.addEventListener('click', () => close(false));
  // 바깥(어두운 부분)을 누르면 아니오
  root.addEventListener('click', (e) => { if (e?.target === root) close(false); });
  return function ask(message, okText = null) {
    close(false); // 이미 열린 질문이 있으면 아니오로 닫는다
    if (okText !== null) { okBack = ok.textContent; ok.textContent = okText; }
    text.textContent = message;
    root.hidden = false;
    ok.focus?.();
    return new Promise((resolve) => { done = resolve; });
  };
}
