# python tools/e2e_wfc.py [截圖資料夾] —— Playwright 瀏覽器測試（自己在 port 8951 起伺服器）
import sys, os, threading, http.server, functools, json
from playwright.sync_api import sync_playwright
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
shots = sys.argv[1] if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Q, directory=root)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8951), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
P = F = 0
def ok(c, m):
    global P, F
    if c: P += 1
    else: F += 1; print('✗', m)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/script.google.com/**', lambda r: r.fulfill(status=200, body=json.dumps({'marquee': ['測試公告 A', '測試公告 B']}), headers={'content-type': 'application/json', 'access-control-allow-origin': '*'}))
    pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    pg.route('**/visitor-badge.laobi.icu/**', lambda r: r.fulfill(status=200, body='<svg xmlns="http://www.w3.org/2000/svg" width="80" height="20"/>', headers={'content-type': 'image/svg+xml'}))
    pg.goto('http://127.0.0.1:8951/index.html')
    pg.wait_for_timeout(600)
    ok(pg.is_visible('#modal.show') and '使用警語' in pg.inner_text('#modalBox'), '首訪警語')
    pg.click('#modalBox [data-act=close]')
    ok(pg.is_visible('#marqueeBar.show') and '測試公告' in pg.inner_text('#marqueeTrack'), '跑馬燈')
    ok(pg.locator('.bed').count() == 8, '基準 8 床（%d）' % pg.locator('.bed').count())
    if shots: pg.screenshot(path=os.path.join(shots, '1-calc.png'), full_page=False)
    # 拖滑桿：坪數改 40 → 床數變多、同步數字欄
    pg.fill('[data-v=totalPing]', '40'); pg.wait_for_timeout(100)
    ok(pg.locator('.bed').count() == 11, '40 坪 11 床（%d）' % pg.locator('.bed').count())
    ok(pg.input_value('[data-r=totalPing]') == '40', '滑桿同步')
    # 範例
    pg.click('[data-preset=spa]'); pg.wait_for_timeout(100)
    st = pg.evaluate('window._tool.S')
    ok(st['price'] == 2600 and pg.evaluate('window._tool.preset') == 'spa', '套用 SPA 範例')
    ok(pg.input_value('[data-v=price]') == '2600', '範例同步輸入欄')
    ok('SPA' in pg.inner_text('.bill'), '結帳單顯示範例名')
    # 人力瓶頸
    pg.click('.grp[data-g=staff] summary')
    pg.fill('[data-v=ftCount]', '1'); pg.fill('[data-v=ptHours]', '0'); pg.wait_for_timeout(100)
    ok('卡在人力' in pg.inner_text('.bneck'), '人力瓶頸提示')
    ok(pg.evaluate('window._tool.preset') == '', '手動調整清掉範例')
    # 健檢分頁
    pg.click('[data-tab=check]')
    ok(pg.locator('.gauge').count() == 8, '八項燈號')
    ok('人手不夠' in pg.inner_text('#panel-check .dx'), '診斷：人手不夠')
    ok('廣告用語' in pg.inner_text('#panel-check .dx'), '廣告用語提醒')
    # AI 貼回
    pg.click('[data-act=aiCopy]')
    prompt = pg.evaluate('window._tool.aiPrompt()')
    ok('不要更改' in prompt and '瓶頸' in prompt, 'AI 提示詞')
    pg.click('[data-act=aiPaste]')
    pg.fill('#aiPasteBox', '說明 {"summary":"先補師傅","actions":[{"what":"增加計件工時","how":"晚上補兩位","check":"實際節數"}],"ask":"抽成怎麼報稅"} 完')
    pg.click('[data-act=aiPasteApply]')
    ok('先補師傅' in pg.inner_text('.aiout'), 'AI 貼回顯示')
    # 敏感度
    pg.click('[data-tab=sens]')
    ok(pg.locator('.sens td').count() == 25 and pg.locator('.sens td.base').count() == 1, '敏感度 5×5')
    # 方案比較
    pg.click('[data-tab=plans]')
    pg.fill('#planName', '方案A'); pg.click('[data-act=planSave]')
    pg.click('[data-tab=calc]'); pg.click('[data-preset=foot]')
    pg.click('[data-tab=plans]'); pg.fill('#planName', '方案B'); pg.click('[data-act=planSave]')
    ok(pg.locator('.saved li').count() == 2, '兩個方案')
    ok(pg.locator('#panel-plans table.cmp thead th').count() == 4, '比較表 3 欄＋項目')
    pg.fill('#planName', '方案A'); pg.click('[data-act=planSave]')
    ok('覆蓋' in pg.inner_text('#modalBox'), '同名詢問覆蓋'); pg.click('[data-act=planOverwrite]')
    pg.click('[data-plan=load][data-i="0"]')
    ok(pg.evaluate('window._tool.preset') == 'foot', '載入方案A（已被覆蓋成腳底按摩）')
    pg.click('[data-tab=plans]'); pg.click('[data-plan=rename][data-i="1"]'); pg.fill('#renameBox', '<b>B2</b>'); pg.click('[data-act=planRenameYes]')
    pg.click('[data-tab=plans]')
    ok('<b>B2</b>' in pg.inner_text('.saved'), '改名跳脫 HTML')
    if shots: pg.screenshot(path=os.path.join(shots, '4-plans.png'), full_page=True)
    # 重新整理保留狀態
    pg.reload(); pg.wait_for_timeout(400)
    ok(not pg.is_visible('#modal.show'), '第二次不再跳警語')
    ok(pg.evaluate('window._tool.S')['price'] == 900, 'reload 保留數字')
    # 設定
    pg.click('[data-act=settings]')
    ok(pg.locator('.set-sec').count() == 4, '⚙ 四個收合區')
    pg.click('.set-sec[data-sec=about] summary')
    ok('蔡豐全' in pg.inner_text('.set-sec[data-sec=about]'), '關於本工具')
    pg.click('.set-sec[data-sec=view] summary'); pg.click('[data-fontsize=xl]')
    ok(pg.evaluate("document.documentElement.dataset.fsize") == 'xl', '大字')
    pg.click('[data-fontsize=m]')
    with pg.expect_download() as d:
        pg.click('.set-sec[data-sec=data] summary') if not pg.is_visible('[data-act=backup]') else None
        pg.click('[data-act=backup]')
    bk = json.load(open(d.value.path(), encoding='utf-8'))
    ok(bk['app'] == 'wellness-feasibility-calculator' and len(bk['plans']) == 2, '備份含方案')
    pg.click('#modalBox [data-act=close]')
    # 重設
    pg.click('[data-tab=calc]'); pg.click('[data-act=reset]')
    ok(pg.evaluate('window._tool.S')['price'] == 1300, '重設為基準')
    pg.click('[data-tab=plans]'); ok(pg.locator('.saved li').count() == 2, '重設不刪方案')
    # 還原
    pg.click('[data-act=settings]'); pg.click('.set-sec[data-sec=data] summary') if not pg.is_visible('[data-act=restore]') else None
    pg.set_input_files('#restoreFile', d.value.path()); pg.wait_for_timeout(300)
    ok(pg.evaluate('window._tool.S')['price'] == bk['state']['price'], '從備份還原')
    # 列印報表
    pg.evaluate('window._tool.buildPrint()')
    rep = pg.inner_text('#printReport')
    ok('每月損益' in rep and '試算假設' in rep and '診斷與建議' in rep, '列印報表內容')
    pg.emulate_media(media='print')
    ok(pg.is_visible('#printReport') and not pg.is_visible('#app'), '列印只印報表')
    ok(pg.evaluate("getComputedStyle(document.getElementById('pdfWatermark')).display") == 'flex', '列印浮水印')
    if shots: pg.pdf(path=os.path.join(shots, 'report.pdf'))
    pg.emulate_media(media='screen')
    # 手冊
    pg.goto('http://127.0.0.1:8951/manual.html')
    ok(pg.locator('#creator .mk-creator').count() == 1, '手冊創作者區塊')
    # SW / manifest
    pg.goto('http://127.0.0.1:8951/index.html'); pg.wait_for_timeout(800)
    ok(pg.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r)"), 'service worker 註冊')
    man = pg.evaluate("fetch('manifest.json').then(r => r.json())")
    ok(man['short_name'] == '舒壓館試算', 'manifest')
    # 手機
    m = b.new_page(viewport={'width': 390, 'height': 844})
    m.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    m.goto('http://127.0.0.1:8951/index.html'); m.wait_for_timeout(500)
    if m.is_visible('#modal.show'): m.click('#modalBox [data-act=close]')
    ok(m.evaluate('document.documentElement.scrollWidth <= 392'), '390px 無橫向捲動（%s）' % m.evaluate('document.documentElement.scrollWidth'))
    if shots: m.screenshot(path=os.path.join(shots, '5-mobile.png'), full_page=False)
    if shots:
        pg.click('[data-tab=check]'); pg.screenshot(path=os.path.join(shots, '2-check.png'), full_page=True)
        pg.click('[data-tab=sens]'); pg.screenshot(path=os.path.join(shots, '3-sens.png'), full_page=False)
    ok(not errs, '沒有 JS 錯誤：%s' % errs)
    b.close()
srv.shutdown()
print('通過 %d，失敗 %d' % (P, F))
sys.exit(1 if F else 0)
