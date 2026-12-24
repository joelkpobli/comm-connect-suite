"""Connexion au compte Weechat (même compte que le site) et lecture des soldes.

Utilise uniquement la clé publique (anon) : les droits sont contrôlés côté
serveur par les règles d'accès Supabase. Aucun secret n'est stocké ici.
La session (jeton de rafraîchissement) est gardée dans %APPDATA%/Weechat.
"""
import json
import os
import threading
import time
import uuid
import urllib.error
import urllib.request

URL = "https://psairuwdemxnwdkhpzsw.supabase.co"
ANON = ("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBzYWlydXdkZW14bndka2hwenN3Iiwicm9sZSI6"
        "ImFub24iLCJpYXQiOjE3OTIxMTE3NzQsImV4cCI6MjEwNzY4Nzc3NH0.uHihAQ6uLE_dkQDamLA4VI3ZbTk5XqjAjhVeXeoCMMQ")
SITE = "https://www.weechat.online"
_DIR = os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "Weechat")
_FILE = os.path.join(_DIR, "session.json")


class AuthError(Exception):
    pass


def _req(path, body=None, token=None):
    headers = {"apikey": ANON, "Content-Type": "application/json",
               "Authorization": f"Bearer {token or ANON}"}
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(URL + path, data=data, headers=headers,
                                 method="POST" if data is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read())
            msg = j.get("msg") or j.get("error_description")
        except Exception:
            msg = None
        if e.code in (400, 401):
            raise AuthError(msg or "Email ou mot de passe incorrect, ou email non confirmé.")
        raise AuthError(f"Erreur serveur ({e.code}).")
    except urllib.error.URLError:
        raise AuthError("Pas de connexion Internet.")


def _save(s):
    if not s.get("expires_at"):
        s["expires_at"] = time.time() + int(s.get("expires_in") or 3600)
    os.makedirs(_DIR, exist_ok=True)
    with open(_FILE, "w", encoding="utf-8") as f:
        json.dump({"refresh_token": s["refresh_token"]}, f)


def sign_in(email, password):
    s = _req("/auth/v1/token?grant_type=password", {"email": email, "password": password})
    _save(s)
    return s


def profile(session):
    """Profil propriétaire commun au site ; aucun avatar d'appel n'est modifié."""
    owner = session.get("user", {}).get("id")
    if not owner:
        raise AuthError("Reconnectez-vous pour charger votre profil.")
    token = session["access_token"]
    rows = _req("/rest/v1/profiles?id=eq." + owner +
                "&select=display_name,avatar_choice,avatar_path&limit=1", token=token)
    if not rows:
        raise AuthError("Profil indisponible.")
    row = rows[0]
    result = {"name": row.get("display_name") or session.get("user", {}).get("email", ""),
              "choice": row.get("avatar_choice") or "initials", "photo": None}
    path = row.get("avatar_path")
    if result["choice"] == "photo" and path and path.startswith(owner + "/"):
        try:
            import urllib.parse
            signed = _req("/storage/v1/object/sign/profile-photos/" + urllib.parse.quote(path, safe="/"),
                          {"expiresIn": 60}, token=token)
            relative = signed.get("signedURL", "")
            if not relative.startswith("/object/sign/profile-photos/" + owner + "/"):
                return result
            # A private signed URL is used only here, never logged or persisted.
            with urllib.request.urlopen(URL + "/storage/v1" + relative, timeout=10) as response:
                raw = response.read(2 * 1024 * 1024 + 1)
                if len(raw) <= 2 * 1024 * 1024:
                    result["photo"] = raw
        except (AuthError, urllib.error.URLError, OSError, ValueError, TypeError):
            pass  # Identity stays usable when the optional photo cannot be loaded.
    return result


def profile_symbol(name, choice):
    symbols = {"orbit": "◎", "spark": "✦", "leaf": "♧", "wave": "≋"}
    return symbols.get(choice) or "".join(p[0].upper() for p in name.split()[:2]) or "W"


GOOGLE_PORT = 53682
GOOGLE_REDIRECT = f"http://127.0.0.1:{GOOGLE_PORT}/callback"


def sign_in_google(open_url, timeout=180):
    """Connexion Google par le navigateur (PKCE) : ouvre une session propre à l'application.

    Le navigateur revient sur 127.0.0.1 (ce PC uniquement) avec un code à usage unique,
    échangé ici contre une session. Aucun mot de passe n'est demandé.
    """
    import base64
    import hashlib
    import http.server
    import secrets
    import urllib.parse

    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    result = {}

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            u = urllib.parse.urlparse(self.path)
            if u.path != "/callback":
                self.send_response(404)
                self.end_headers()
                return
            q = urllib.parse.parse_qs(u.query)
            result["code"] = (q.get("code") or [None])[0]
            result["error"] = (q.get("error_description") or q.get("error") or [None])[0]
            ok = bool(result["code"])
            body = ("<h2>Connexion réussie.</h2><p>Vous pouvez fermer cet onglet et revenir dans Weechat.</p>" if ok
                    else "<h2>Connexion annulée.</h2><p>Revenez dans Weechat pour réessayer.</p>")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(f"<html><body style='font-family:sans-serif;text-align:center;padding:60px'>{body}</body></html>".encode())

        def log_message(self, *a):
            pass

    try:
        srv = http.server.HTTPServer(("127.0.0.1", GOOGLE_PORT), H)
    except OSError:
        raise AuthError("Le port de connexion est occupé. Fermez l'autre fenêtre Weechat et réessayez.")
    srv.timeout = 1
    params = urllib.parse.urlencode({"provider": "google", "redirect_to": GOOGLE_REDIRECT,
                                     "code_challenge": challenge, "code_challenge_method": "s256"})
    open_url(f"{URL}/auth/v1/authorize?{params}")
    import time as _t
    end = _t.time() + timeout
    try:
        while "code" not in result and _t.time() < end:
            srv.handle_request()
    finally:
        srv.server_close()
    if not result.get("code"):
        raise AuthError(result.get("error") or "Connexion Google non terminée. Réessayez.")
    s = _req("/auth/v1/token?grant_type=pkce", {"auth_code": result["code"], "code_verifier": verifier})
    _save(s)
    return s


def restore():
    """Reprend la session mémorisée ; None si absente ou expirée."""
    try:
        with open(_FILE, encoding="utf-8") as f:
            rt = json.load(f)["refresh_token"]
        s = _req("/auth/v1/token?grant_type=refresh_token", {"refresh_token": rt})
        _save(s)
        return s
    except (OSError, KeyError, ValueError, AuthError):
        return None


_fresh_lock = threading.Lock()


def fresh(session):
    """Renvoie une session au jeton valide : le renouvelle en silence s'il expire dans moins de 2 minutes.

    Le jeton d'accès ne vit qu'une heure ; sans cela, un logiciel resté ouvert
    affiche une erreur 403 au démarrage d'un appel.
    """
    if not session:
        return session
    with _fresh_lock:
        try:
            left = float(session.get("expires_at") or 0) - time.time()
        except (TypeError, ValueError):
            left = 0
        if left > 120:
            return session
        return restore() or session


def sign_out():
    try:
        os.remove(_FILE)
    except OSError:
        pass


def balances(session):
    """Solde de points (Swap Live) et secondes audio, lus côté serveur."""
    tok = session["access_token"]
    totals = _req("/rest/v1/rpc/get_credit_totals", {}, tok) or []
    points = totals[0]["balance"] if totals else 0
    seconds = _req("/rest/v1/rpc/get_audio_seconds", {}, tok) or 0
    return int(points or 0), int(seconds or 0)


def studio_seconds(session):
    """Heures Studio indépendantes ; None si le serveur ne propose pas ce portefeuille."""
    try:
        result = _req("/rest/v1/rpc/get_studio_account", {}, session["access_token"]) or []
        return int(result[0].get("seconds") or 0) if result else 0
    except AuthError:
        return None


def stream_pass(session):
    """Droits de diffusion en direct, jugés avec l'horloge du serveur : {"replay": bool, "live": bool, dates de fin}."""
    rows = _req("/rest/v1/rpc/get_stream_pass", {}, session["access_token"]) or []
    row = rows[0] if isinstance(rows, list) and rows else rows if isinstance(rows, dict) else {}
    return {"replay": bool(row.get("replay_active")), "live": bool(row.get("live_active")),
            "replay_until": row.get("replay_until"), "live_until": row.get("live_until")}


def has_license(session):
    """Licence Weechat Camera lue côté serveur (app_metadata, non modifiable par l'utilisateur)."""
    u = _req("/auth/v1/user", None, session["access_token"]) or {}
    return bool((u.get("app_metadata") or {}).get("camera_license"))


class ChargeError(Exception):
    def __init__(self, code, balance=None):
        super().__init__(code)
        self.code, self.balance = code, balance


def charge_block(session, service, session_id, block):
    """Débite un bloc de 10 s (tarif fixé par le serveur). Lève ChargeError si refusé."""
    body = json.dumps({"service": service, "sessionId": session_id, "block": block}).encode()
    req = urllib.request.Request(SITE + "/api/public/desktop-charge", data=body, method="POST",
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {session['access_token']}"})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read())["balance"]
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read())
        except Exception:
            j = {}
        raise ChargeError(j.get("error") or ("unauthorized" if e.code == 401 else "failed"), j.get("balance"))
    except urllib.error.URLError:
        raise ChargeError("offline")


def voice_session(session, kind="voice"):
    """Accès de courte durée à la voix traduite de l'appel en cours (mode Voix & Traduction).

    Refusé ("not_in_call") tant que l'appel n'est pas ouvert dans ce mode et payé. Aucun point débité ici.
    `kind="captions"` demande l'accès aux sous-titres de l'interlocuteur, aux mêmes conditions.
    La réponse de la voix porte `voice` : la voix importée du compte si elle est prête, sinon None.
    """
    req = urllib.request.Request(SITE + "/api/public/desktop-voice", data=json.dumps({"kind": kind}).encode(), method="POST",
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {session['access_token']}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read())
        except Exception:
            j = {}
        raise ChargeError(j.get("error") or ("unauthorized" if e.code == 401 else "failed"))
    except (urllib.error.URLError, OSError):
        raise ChargeError("offline")


def voice_clone(session, action, **fields):
    """Voix importée du compte : action "import" (type, lang), "status" ou "delete". Lève ChargeError si refusé."""
    body = json.dumps(dict(fields, action=action)).encode()
    req = urllib.request.Request(SITE + "/api/public/desktop-voice-clone", data=body, method="POST",
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {session['access_token']}"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read())
        except Exception:
            j = {}
        raise ChargeError(j.get("error") or ("unauthorized" if e.code == 401 else "failed"))
    except (urllib.error.URLError, OSError):
        raise ChargeError("offline")


def upload_sample(upload, path, mime):
    """Envoie le fichier audio directement au service de voix (formulaire signé remis par le site).

    Le fichier ne passe pas par Weechat et n'y est pas conservé. Lève ChargeError("upload") si l'envoi échoue.
    """
    mark = "weechat" + uuid.uuid4().hex
    parts = []
    for name, value in upload["fields"].items():
        parts.append(f'--{mark}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    with open(path, "rb") as fh:
        data = fh.read()
    parts.append(f'--{mark}\r\nContent-Disposition: form-data; name="file"; filename="voice"\r\n'
                 f'Content-Type: {mime}\r\n\r\n'.encode() + data + f"\r\n--{mark}--\r\n".encode())
    req = urllib.request.Request(upload["url"], data=b"".join(parts), method="POST",
                                 headers={"Content-Type": f"multipart/form-data; boundary={mark}"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            if r.status >= 300:
                raise ChargeError("upload")
    except (urllib.error.URLError, OSError):
        raise ChargeError("upload")


def cloud_session(session, session_id, action="start", avatar=None, mode="visual", scene="avatar", outfit=None, resolution=None, background=None):
    """Ouvre (ou libère) la session Swap Live du compte auprès de Weechat.

    `avatar` : portrait JPEG en base64. `scene` : « avatar » (décor de la photo d'avatar) ou « room » (pièce réelle).
    `outfit` : image de tenue en base64, portée par l'avatar pendant cet appel ; absente = tenue de l'avatar.
    Renvoie {status, live} ; `live` contient les accès de courte
    durée de cet appel uniquement. Aucun point n'est débité par cet appel.
    Lève ChargeError si le compte ne peut pas démarrer (licence, solde, session, réseau).
    """
    payload = {"sessionId": session_id, "action": action}
    if action == "start":
        payload.update({"engine": "vidu", "avatar": avatar, "mode": mode, "scene": scene if scene in ("room", "library") else "avatar"})
        if resolution is not None:
            if resolution not in ("720p", "1080p"):
                raise ChargeError("resolution")
            payload["resolution"] = resolution
        if background:
            if outfit:
                raise ChargeError("reference_limit")
            payload["background"] = background
        if outfit:
            payload["outfit"] = outfit
    body = json.dumps(payload).encode()
    req = urllib.request.Request(SITE + "/api/public/cloud-endpoint", data=body, method="POST",
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {session['access_token']}"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read())
        except Exception:
            j = {}
        raise ChargeError(j.get("error") or ("unauthorized" if e.code == 401 else "failed"))
    except (urllib.error.URLError, OSError):
        raise ChargeError("offline")


def _ai(session, body, timeout=120):
    req = urllib.request.Request(SITE + "/api/public/desktop-ai", data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {session['access_token']}"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read())
        except Exception:
            return {"ok": False, "error": "unauthorized" if e.code == 401 else "failed"}
    except urllib.error.URLError:
        return {"ok": False, "error": "offline"}


def start_character_swap(session, video_path, photo_path, scenery="photo"):
    """Envoie vidéo (15 s max) + photo au serveur Weechat. Prix et durée fixés côté serveur."""
    import base64, mimetypes
    with open(video_path, "rb") as f:
        video = base64.b64encode(f.read()).decode()
    mime = mimetypes.guess_type(photo_path)[0] or "image/jpeg"
    if mime not in ("image/png", "image/jpeg", "image/webp"):
        mime = "image/jpeg"
    with open(photo_path, "rb") as f:
        photo = f"data:{mime};base64," + base64.b64encode(f.read()).decode()
    return _ai(session, {"action": "start", "video": video, "characterImage": photo, "scenery": scenery}, timeout=300)


def character_swap_status(session, ticket):
    return _ai(session, {"action": "status", "ticket": ticket}, timeout=30)
