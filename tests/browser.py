"""Run against an already running local copy with Python Playwright and Chromium."""
import os

from playwright.sync_api import sync_playwright

BASE = os.environ.get("ARCADE_URL", "http://127.0.0.1:3000/")
GAMES = ("grid", "sequence", "cards", "number", "maze", "objects", "color", "sound")
KEY = "hanse-memory-arcade"


def inspect_page(page):
    assert page.locator("html").evaluate("(el) => el.scrollWidth <= innerWidth")
    page.wait_for_function("Array.from(document.images).every(img => img.complete && img.naturalWidth)")


def install_rng(page, game, level, seed):
    return page.evaluate(
        """async ([id, level, seed]) => {
          const module = await import(new URL('./js/games/index.js', location.href));
          const seeded = (state) => () => {
            state = (Math.imul(1664525, state) + 1013904223) >>> 0;
            return state / 2 ** 32;
          };
          Math.random = seeded(seed);
          return module.games.find(game => game.id === id).create(level, seeded(seed));
        }""",
        [game, level, seed],
    )


def action(page, value, touch=False):
    control = page.locator(f'[data-act="{value}"]')
    (control.tap if touch else control.click)()


def advance(page, expected):
    for _ in range(36):
        if page.locator("#phase-label").text_content() == expected:
            return
        page.clock.run_for(300)
    raise AssertionError(f"Expected {expected}, got {page.locator('#phase-label').text_content()}")


def maze_moves(round_data):
    size = round_data["size"]
    trail = round_data["trail"]
    return [
        {1: "right", -1: "left", size: "down", -size: "up"}[end - start]
        for start, end in zip(trail, trail[1:])
    ]


def solve(page, game, data):
    if game in ("grid", "sequence", "sound"):
        for value in data["target"]:
            action(page, value, touch=True)
    elif game == "cards":
        deck = data["deck"]
        first = 0
        wrong = next(index for index, face in enumerate(deck) if face != deck[first])
        action(page, first)
        action(page, wrong)
        action(page, 2)
        assert page.locator("#hearts").get_attribute("data-count") == "3"
        page.clock.run_for(720)
        for face in set(deck):
            for index, value in enumerate(deck):
                if value == face:
                    action(page, index)
    elif game == "number":
        page.keyboard.type(data["target"])
        page.keyboard.press("Backspace")
        page.keyboard.type(data["target"][-1])
        page.keyboard.press("Enter")
    elif game == "maze":
        moves = maze_moves(data)
        board = page.locator(".maze-board").bounding_box()
        x, y = board["x"] + board["width"] / 2, board["y"] + board["height"] / 2
        dx, dy = {"up": (0, -30), "down": (0, 30), "left": (-30, 0), "right": (30, 0)}[moves[0]]
        cdp = page.context.new_cdp_session(page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx, "y": y + dy}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        cdp.detach()
        player_cell = page.locator(".maze-player").evaluate(
            "(img) => Array.from(img.parentElement.parentElement.children).indexOf(img.parentElement)"
        )
        assert player_cell == data["trail"][1]
        page.keyboard.press(f"Arrow{moves[1].capitalize()}")
        for move in moves[2:]:
            action(page, move, touch=True)
    elif game == "objects":
        for index in data["target"]:
            action(page, index)
        action(page, "submit")
    elif game == "color":
        for index, value in enumerate(data["target"]):
            action(page, f"paint-{value}", touch=True)
            action(page, f"cell-{index}", touch=True)
        action(page, "submit", touch=True)


def fail(page, game, data):
    if game == "grid":
        action(page, next(index for index in range(data["size"] ** 2) if index not in data["target"]))
    elif game in ("sequence", "sound"):
        action(page, (data["target"][0] + 1) % data["count"])
    elif game == "cards":
        page.clock.run_for(data["limit"] + 100)
    elif game == "maze":
        action(page, next(move for move in ("up", "down", "left", "right") if move != maze_moves(data)[0]))
    else:
        action(page, "submit")


def check_games(page):
    for index, game in enumerate(GAMES):
        page.goto(BASE + "#games", wait_until="networkidle")
        page.reload(wait_until="networkidle")
        page.locator(f'[data-game="{game}"]').tap()
        page.locator('[data-difficulty="hard"]').click()
        if game == "sound":
            page.locator('[data-setting="visual"]').check()
        page.evaluate(
            """() => {
              window.plays = 0;
              if (!window.OscillatorNode) return;
              const original = OscillatorNode.prototype.start;
              OscillatorNode.prototype.start = function (...args) {
                window.plays++;
                return original.apply(this, args);
              };
            }"""
        )
        data = install_rng(page, game, 4, 137 + index)
        page.locator('[data-command="start"]').tap()
        advance(page, "기억하세요!")
        assert page.locator('#board').get_attribute('class') == 'board blocked'
        if game == "grid":
            page.locator('[data-command="pause"]').click()
            page.clock.run_for(6000)
            assert page.locator("#phase-label").text_content() == "일시정지"
            page.locator('[data-command="resume"]').click()
        advance(page, "정답을 입력하세요!")
        inspect_page(page)
        if game == "sound":
            assert page.evaluate("window.plays") >= len(data["target"])
        next_round = install_rng(page, game, 5, 1500 + index)
        solve(page, game, data)
        assert page.locator("#phase-label").text_content() == "정답!", game
        assert page.locator("#combo").text_content() == "1×"
        assert page.locator("#score").text_content() != "0"
        advance(page, "정답을 입력하세요!")
        assert page.locator("#level").text_content() == "Lv.5"
        fail(page, game, next_round)
        assert page.locator("#phase-label").text_content() == "아쉬워요!", game
        assert page.locator("#hearts").get_attribute("data-count") == "2"
        assert page.locator("#combo").text_content() == "0×"
        page.locator('[data-command="pause"]').click()
        page.locator('[data-command="end"]').click()
        assert page.locator(".result-metrics").is_visible()
        assert page.locator(".high-score").is_visible()
        if game == "sound":
            assert page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).games.sound.modes['hard:visual'].best") > 0
        print(f"{game}: success, failure, level, health, score and result", flush=True)


def check_session_lifecycle(page):
    page.goto(BASE + "#games", wait_until="networkidle")
    page.reload(wait_until="networkidle")
    page.locator('[data-game="grid"]').click()
    page.locator('[data-command="practice"]').click()
    advance(page, "정답을 입력하세요!")
    wrong = page.evaluate("""() => {
      const choices = [...document.querySelectorAll('#board [data-act]')];
      return choices.map(choice => choice.dataset.act);
    }""")
    assert len(wrong) == 9
    page.clock.run_for(25000)
    assert page.get_by_role("heading", name="연습 완료").is_visible()
    assert page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).games.grid.plays") == 1
    round_data = install_rng(page, "grid", 1, 2000)
    page.locator('[data-command="start"]').click()
    advance(page, "기억하세요!")
    page.evaluate("""() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    }""")
    assert page.locator("#phase-label").text_content() == "일시정지"
    page.locator('[data-command="resume"]').click()
    for hearts in (2, 1, 0):
        advance(page, "정답을 입력하세요!")
        next_data = install_rng(page, "grid", 1, 800 + hearts)
        fail(page, "grid", round_data)
        assert page.locator("#hearts").get_attribute("data-count") == str(hearts)
        round_data = next_data
    page.clock.run_for(2000)
    assert page.get_by_role("heading", name="게임 결과").is_visible()
    page.locator('[data-command="start"]').click()
    advance(page, "기억하세요!")
    page.locator('.play-heading a[href="#home"]').click()
    page.clock.run_for(7000)
    assert page.get_by_role("heading", name="한세고 두뇌 게임!").is_visible()
    page.reload(wait_until="networkidle")
    page.locator('#mobile a[href="#records"]').click()
    assert page.locator(".recent li").count() == 9
    page.locator('#mobile a[href="#stats"]').click()
    assert page.locator(".trend").count() == 1
    page.locator('#mobile a[href="#settings"]').click()
    page.locator('[data-setting="reduced"]').check()
    page.reload(wait_until="networkidle")
    assert page.locator("html").get_attribute("class") == "reduced"
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.locator('[data-command="reset"]').click()
    assert page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).recent.length") == 9
    page.once("dialog", lambda dialog: dialog.accept())
    page.locator('[data-command="reset"]').click()
    assert page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).recent.length") == 0
    print("tutorial, background pause, exhausted hearts, restart, navigation and persistence", flush=True)


def check_layout(browser):
    page = browser.new_page()
    for width, height in [(320, 640), (360, 780), (390, 844), (430, 932), (844, 390), (768, 1024), (1440, 1000)]:
        page.set_viewport_size({"width": width, "height": height})
        for route in ("home", "games", "records", "stats", "settings"):
            page.goto(BASE + "#" + route, wait_until="load")
            inspect_page(page)
    page.close()
    print("320/360/390/430 px, landscape, tablet and desktop navigation layout", flush=True)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    page = browser.new_page(viewport={"width": 320, "height": 680}, has_touch=True, is_mobile=True)
    issues = []
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.on("response", lambda response: issues.append(f"{response.status} {response.url}") if response.status >= 400 else None)
    page.set_default_timeout(8000)
    page.clock.install()
    check_games(page)
    check_session_lifecycle(page)
    assert not issues, issues
    check_layout(browser)
    corrupt = browser.new_page()
    corrupt.add_init_script(f"localStorage.setItem('{KEY}', '{{')")
    corrupt.goto(BASE, wait_until="load")
    assert corrupt.locator(".game-card").count() == 8
    corrupt.close()
    restricted = browser.new_page()
    restricted.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });")
    restricted.goto(BASE, wait_until="load")
    restricted.locator('[data-game="number"]').click()
    assert restricted.get_by_role("heading", name="넘버 메모리").is_visible()
    print("corrupted and unavailable storage fallback", flush=True)
