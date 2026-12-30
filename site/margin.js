import { $, hint } from './base.js';
import * as N from './notes.js';
import * as reader from './reader.js';
/* The margin of the page: a note beside a sentence, or a hard sentence explained. Reading waits meanwhile. */
const box = $('#jot'), q = $('#jotq'), t = $('#jott'), say = $('#jots'), out = $('#joto'), save = $('#jotk'); let on = null, busy = null, timer = null, fresh = '';
function open(g) { reader.pause(); reader.setHold(true); on = g; q.textContent = g.t; box.hidden = false; void box.offsetWidth; box.classList.add('in'); }
export function shut() { if (box.hidden) return; busy?.abort(); busy = null; if (timer) { clearTimeout(timer); timer = null; N.keep(reader.B.n); reader.ink(); } t.blur(); box.classList.remove('in'); setTimeout(() => { if (!box.classList.contains('in')) box.hidden = true; }, 300); reader.setHold(false); on = null; }
/* a note needs its sentence marked, so an unmarked one takes the ink of a main idea */
const anchor = g => N.inked(reader.B.n, g) || N.stroke(reader.B.n, [g], 'y')[0];
export function note(g) { const h = anchor(g); reader.ink(); open({ ...g, t: h.t }); on.h = h; out.hidden = save.hidden = true; t.hidden = false; t.value = h.n || ''; say.textContent = ''; t.focus(); }
t.oninput = () => { const h = on?.h; if (!h) return; h.n = t.value; h.u = Date.now(); clearTimeout(timer); timer = setTimeout(async () => { timer = null; const ok = await N.keep(reader.B.n); say.textContent = ok ? 'Đã lưu bên câu này' : 'Chưa lưu được trên máy này'; reader.ink(); }, 400); };
export async function explain(g, around) {
  if (!N.can()) return hint('Mở trang này trong Claude khi đã đăng nhập để được giảng câu này.'); open(g); t.hidden = save.hidden = true; out.hidden = false; out.textContent = 'Đang tìm lời giảng'; say.textContent = ''; const c = busy = new AbortController();
  try { fresh = await N.respond(reader.B.n, 'why', `Câu cần giảng: “${g.t}”\nNhững câu xung quanh: ${around}`, [], [g.c, g.f], x => { if (!c.signal.aborted) out.textContent = x; }, c.signal); if (c.signal.aborted) return; out.textContent = fresh; save.hidden = false; }
  catch (e) { if (!c.signal.aborted) out.textContent = e?.code === 'rate_limited' ? 'Claude đang bận. Bạn thử lại sau ít phút nhé.' : e?.code === 'not_granted' ? 'Bạn chưa cho phép trang này hỏi Claude. Mở lại trang và chọn cho phép.' : 'Chưa giảng được câu này. Kiểm tra mạng rồi thử lại.'; }
}
save.onclick = async () => { const h = anchor(on); h.n = [h.n, fresh].filter(Boolean).join('\n'); h.u = Date.now(); await N.keep(reader.B.n); reader.ink(); shut(); hint('Lời giảng đã nằm trong ghi chú của câu ấy. Chạm vào câu để xem lại.'); };
$('#jotx').onclick = shut;
addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopImmediatePropagation(); shut(); } }, true);
