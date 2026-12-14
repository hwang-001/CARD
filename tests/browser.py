"""Run against an already running local copy with Python Playwright and Chromium."""
import os

from playwright.sync_api import sync_playwright

BASE = os.environ.get("ARCADE_URL", "http://127.0.0.1:3000/")
GAMES = ("grid", "sequence", "cards", "number", "maze", "objects", "color", "sound")
KEY = "hanse-memory-arcade"


def inspect_page(page):
    assert page.locator("html").evaluate("(el) => el.scrollWidth <= innerWidth")
    page.wait_for_function("Array.from(document.images).every(img => img.complete && img.naturalWidth)")


def install_rng(page, game, level, seed, options=None):
    return page.evaluate(
        """async ([id, level, seed, options]) => {
          const module = await import(new URL('./js/games/index.js', location.href));
          const seeded = (state) => () => {
            state = (Math.imul(1664525, state) + 1013904223) >>> 0;
            return state / 2 ** 32;
          };
          Math.random = seeded(seed);
          return module.games.find(game => game.id === id).create(level, seeded(seed), options);
        }""",
        [game, level, seed, options or {}],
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
        player_cell = page.locator(".maze-actor").get_attribute("data-position")
        assert int(player_cell) == data["trail"][1]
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
              if (!window.AudioBufferSourceNode) return;
              const original = AudioBufferSourceNode.prototype.start;
              AudioBufferSourceNode.prototype.start = function (...args) {
                if (!this.loop) window.plays++;
                return original.apply(this, args);
              };
            }"""
        )
        data = install_rng(page, game, 4, 137 + index, {"difficulty": "hard"})
        page.locator('[data-command="start"]').tap()
        page.locator("#phase-label").wait_for()
        advance(page, "기억하세요!")
        assert page.locator('#board').get_attribute('class') == 'board blocked'
        if game == "grid":
            page.locator('[data-command="pause"]').click()
            page.clock.run_for(6000)
            assert page.locator("#phase-label").text_content() == "일시정지"
            page.locator('[data-command="resume"]').click()
            page.get_by_text('이어서 플레이', exact=True).wait_for(state='hidden')
        advance(page, "정답을 입력하세요!")
        inspect_page(page)
        if game == "sound":
            assert page.evaluate("window.plays") >= len(data["target"])
        next_round = install_rng(page, game, 5, 1500 + index, {"difficulty": "hard"})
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
            assert page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).games.sound.modes['hard:visual:v3'].best") > 0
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
    page.get_by_role("heading", name="나의 기록", exact=True).wait_for()
    assert page.locator(".recent li").count() == 9
    page.locator('#mobile a[href="#stats"]').click()
    page.locator(".trend").wait_for()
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


def check_v02(page):
    page.goto(BASE + "#home", wait_until="networkidle")
    page.evaluate(
        """key => localStorage.setItem(key, JSON.stringify({
          version: 1, settings: {sound: false, effects: 0.4},
          tutorials: {color: true}, recent: [],
          games: {color: {best: 980, level: 9, plays: 4, time: 18000, accuracy: 3.5, combo: 4,
            history: [250, 420, 980], modes: {normal: {best: 980, level: 9}}}}
        }))""",
        KEY,
    )
    page.reload(wait_until="networkidle")
    assert page.locator(".hero-build").text_content() == "v0.3"
    page.locator(".hero-actor.actor-serang").tap()
    assert page.locator('.brand img').get_attribute("src").endswith("school-crest.webp")
    assert page.locator('[data-theme="color"] .mini-record').text_content().strip() == "980점 · Lv.9"

    page.locator('[data-game="color"]').tap()
    page.locator('[data-setting="colorMode"][value="pattern"] + span').tap()
    data = install_rng(page, "color", 1, 1535, {"colorMode": "pattern"})
    page.locator('[data-command="start"]').tap()
    advance(page, "기억하세요!")
    assert page.locator(".colors-board .portrait").count() == 4
    page.locator('[data-command="help"]').tap()
    assert page.locator(".pause-overlay p").is_visible()
    page.locator('[data-command="restart"]').tap()
    assert page.locator("#phase-label").text_content() == "준비하세요!"
    data = install_rng(page, "color", 1, 1536, {"colorMode": "pattern"})
    page.locator('[data-command="pause"]').tap()
    page.locator('[data-command="restart"]').tap()
    advance(page, "정답을 입력하세요!")
    solve(page, "color", data)
    assert page.locator("#phase-label").text_content() == "정답!"
    page.locator('[data-command="pause"]').tap()
    page.locator('[data-command="end"]').tap()
    entries = page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).games.color.modes")
    assert entries["normal"]["best"] == 980 and entries["normal:pattern"]["best"] > 0
    page.locator('.actions a[href="#games"]').click()

    page.locator('[data-game="maze"]').tap()
    page.locator('[data-setting="mazeActor"][value="murang"] + span').tap()
    page.locator('[data-command="start"]').tap()
    advance(page, "정답을 입력하세요!")
    assert page.locator(".maze-actor").get_attribute("aria-label") == "무랑이"
    assert page.locator(".maze-cell.goal img").get_attribute("src").endswith("school-crest.webp")
    assert page.locator(".footprint").count() == 0
    page.locator('.play-heading a[href="#home"]').click()

    page.locator('[data-game="grid"]').tap()
    page.locator('[data-setting="gridMode"][value="mix"] + span').tap()
    page.locator('[data-difficulty="hard"]').tap()
    data = install_rng(page, "grid", 4, 1000, {"gridMode": "mix"})
    assert data["casts"]
    page.locator('[data-command="start"]').tap()
    advance(page, "기억하세요!")
    assert page.locator(".search-board .portrait").count() == len(data["target"])
    advance(page, "정답을 입력하세요!")
    assert page.locator(".search-board .portrait").count() == 0
    solve(page, "grid", data)
    assert page.locator(".search-board .portrait").count() == len(data["target"])
    assert page.locator(".tip-portraits .portrait").count() == 2
    print("v0.1 data migration, pattern scores, mascot grid, maze choice, help and restart", flush=True)


def check_audio(browser):
    page = browser.new_page(viewport={"width": 390, "height": 800}, has_touch=True, is_mobile=True)
    page.add_init_script("""(() => {
      window.tracks = [];
      window.samples = [];
      window.effects = 0;
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start = function (time, offset) {
        if (this.loop) {
          this.recorded = {start: time, length: this.buffer.duration};
          window.tracks.push(this.recorded);
        } else if (this.buffer.duration > 7.85) window.samples.push({offset, time});
        return start.apply(this, arguments);
      };
      AudioBufferSourceNode.prototype.stop = function (time) {
        if (this.recorded) this.recorded.end = time;
        return stop.apply(this, arguments);
      };
      const oscillator = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function () {
        window.effects++;
        return oscillator.apply(this, arguments);
      };
    })()""")
    requests = []
    page.on("request", lambda request: requests.append(request.url))
    page.goto(BASE, wait_until="networkidle")
    assert not any("/assets/audio/" in url for url in requests)
    page.locator(".hero-actor.actor-serang").tap()
    page.wait_for_function("window.tracks.length === 1")
    page.locator(".hero-button").tap()
    page.wait_for_function("window.tracks.length === 2")
    assert page.evaluate("tracks[1].start >= tracks[0].end")

    tempos = {"grid": 98, "sequence": 131, "cards": 111, "number": 84, "maze": 109, "objects": 101, "color": 120}
    for game in GAMES[:-1]:
        page.locator(f'[data-game="{game}"]').tap()
        page.locator('[data-command="start"]').tap()
        page.wait_for_function("(duration) => Math.abs(tracks.at(-1)?.length - duration) < 0.06", arg=1920 / tempos[game])
        page.locator('.play-heading a[href="#home"]').tap()
        page.wait_for_function("Math.abs(tracks.at(-1)?.length - 1920 / 106) < 0.06")

    page.locator('[data-game="sound"]').tap()
    page.wait_for_function("Math.abs(tracks.at(-1)?.length - 1920 / 88) < 0.06")
    page.locator('[data-difficulty="easy"]').tap()
    assert page.locator("[data-preview]").count() == 4
    for index, instrument in enumerate(("piano", "xylophone", "marimba", "guitar", "music-box", "bells")):
        page.locator('select[data-setting="instrument"]').select_option(instrument)
        page.locator('[data-preview="7"]').tap()
        page.wait_for_function("(count) => samples.length === count", arg=index + 1)
        assert page.evaluate("samples.at(-1).offset") == 7
        assert any(f"/instruments/{instrument}.mp3" in url for url in requests)

    page.clock.install()
    data = install_rng(page, "sound", 1, 1401, {"difficulty": "easy", "instrument": "bells"})
    page.locator('[data-command="start"]').tap()
    page.locator("#phase-label").wait_for()
    countdown = page.locator(".countdown strong")
    assert countdown.text_content() == "3"
    assert page.locator(".countdown .school").bounding_box()["width"] >= 120
    for label in ("2", "1", "START!"):
        for _ in range(13):
            if countdown.text_content() == label:
                break
            page.clock.run_for(100)
        assert countdown.text_content() == label
    advance(page, "기억하세요!")
    assert page.locator(".piano-key.lit").count() == 0
    effect_count = page.evaluate("effects")
    count_at_memory = page.evaluate("tracks.length")
    scheduled = page.evaluate("samples.slice(-2)")
    assert [item["offset"] for item in scheduled] == [data["keys"][index] for index in data["target"]]
    assert abs(scheduled[1]["time"] - scheduled[0]["time"] - 0.95) < .01
    advance(page, "정답을 입력하세요!")
    assert page.evaluate("effects") == effect_count
    assert page.evaluate("tracks.length") == count_at_memory
    action(page, data["target"][0], touch=True)
    assert page.evaluate("effects") == effect_count
    assert page.evaluate("samples.length") == 9
    action(page, data["target"][1], touch=True)
    assert page.locator("#phase-label").text_content() == "정답!"
    expected = {"home", "games", *GAMES}
    assert all(any(f"/music/{track}.mp3" in url for url in requests) for track in expected)
    assert page.evaluate("tracks.slice(1).every((row, index) => row.start >= tracks[index].end)")
    page.close()
    print("distinct BGM, fade serialization, all six sampled instruments, isolated notes, and countdown", flush=True)


def check_layout(browser):
    page = browser.new_page()
    for width, height in [(320, 640), (360, 780), (390, 844), (430, 932), (844, 390), (768, 1024), (1440, 1000)]:
        page.set_viewport_size({"width": width, "height": height})
        for route, heading in (("home", "한세고 두뇌 게임!"), ("games", "미니게임"), ("records", "나의 기록"),
                               ("stats", "플레이 통계"), ("settings", "설정")):
            page.goto(BASE + "#" + route, wait_until="load")
            page.get_by_role("heading", name=heading, exact=True).wait_for()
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
    check_v02(page)
    assert not issues, issues
    check_layout(browser)
    check_audio(browser)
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
