"""Pass the admin two-factor gate in E2E runs, the way a person would (authenticator code from the secret).

The first run enrols the demo admin and keeps the secret in E2E_TOTP_FILE so later runs can verify.
Codes are never reused: if this step's code was already used, wait for the next 30-second step.
"""
import base64, hmac, hashlib, json, os, struct, time

STATE = os.environ.get("E2E_TOTP_FILE", "/tmp/ysb-e2e-totp.json")

def _load():
    try:
        return json.load(open(STATE))
    except Exception:
        return {}

def _save(d):
    json.dump(d, open(STATE, "w"))

def totp(secret, step):
    key = base64.b32decode(secret.replace(" ", "").upper() + "=" * (-len(secret.replace(" ", "")) % 8))
    h = hmac.new(key, struct.pack(">Q", step), hashlib.sha1).digest()
    o = h[-1] & 0xF
    return str((struct.unpack(">I", h[o:o + 4])[0] & 0x7FFFFFFF) % 1_000_000).zfill(6)

def _fresh_code(d):
    step = int(time.time() // 30)
    if d.get("last", -1) >= step:
        time.sleep(31 - time.time() % 30)
        step = int(time.time() // 30)
    d["last"] = step
    _save(d)
    return totp(d["secret"], step)

async def pass_admin_mfa(pg, base, password="demo1234"):
    await pg.goto(base + "/admin/", wait_until="networkidle")
    await pg.wait_for_timeout(300)
    d = _load()
    if await pg.get_by_text("Set up two-factor authentication").count():
        await pg.get_by_label("Your password").fill(password)
        await pg.get_by_role("button", name="Continue").click()
        secret = (await pg.get_by_test_id("totp-secret").text_content()).strip()
        d = {"secret": secret.replace(" ", "")}
        await pg.get_by_label("Authentication code").fill(_fresh_code(d))
        await pg.get_by_role("button", name="Turn on two-factor").click()
        await pg.get_by_test_id("recovery-codes").wait_for()
        await pg.get_by_label("I've saved my recovery codes").check()
        await pg.get_by_role("button", name="Open admin tools").click()
    elif await pg.get_by_text("Confirm it's you").count():
        if not d.get("secret"):
            raise SystemExit("Admin already has 2FA but the E2E secret file is missing; re-seed the database (npm run db:seed -- --reset).")
        await pg.get_by_label("Authentication code").fill(_fresh_code(d))
        await pg.get_by_role("button", name="Continue").click()
    await pg.wait_for_timeout(500)
