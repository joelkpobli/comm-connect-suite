"""Weechat Swap Live — application de bureau (fenêtre graphique, aucun terminal)."""
import os
import sys

# Sans console (PyInstaller --noconsole), sys.stdout/stderr valent None :
# toute écriture (print, barres de progression des modèles) plantait avec
# "'NoneType' object has no attribute 'write'". On les redirige vers un log.
if sys.stdout is None or sys.stderr is None:
    try:
        _log = open(os.path.join(os.path.expanduser("~"), "Desktop", "weechat_console.txt"),
                    "a", encoding="utf-8", buffering=1)
    except OSError:
        _log = open(os.devnull, "w")
    if sys.stdout is None:
        sys.stdout = _log
    if sys.stderr is None:
        sys.stderr = _log

import threading
import time

# Netteté : sans cela, Windows agrandit la fenêtre comme une image (texte flou).
if sys.platform == "win32":
    try:
        import ctypes
        try:
            ctypes.windll.shcore.SetProcessDpiAwareness(2)  # per-monitor
        except Exception:
            ctypes.windll.user32.SetProcessDPIAware()
    except Exception:
        pass

import tkinter as tk
from tkinter import filedialog, messagebox, ttk

import cv2
from PIL import Image, ImageTk

import weechat_models
import weechat_studio
import weechat_audio
import weechat_swap
import weechat_account
import weechat_voice
import weechat_updater
import weechat_library
import weechat_decor
import weechat_cloud
import weechat_stream
import webbrowser
import uuid

BG, PANEL, FG, MUTED, ACCENT, OK, WARN = "#070B12", "#101C2E", "#e6ecff", "#9fb3ce", "#0885bd", "#237a55", "#ffd27a"
FONT = "Segoe UI"
SUCCESS = "#6ed7a6"
GOLD = "#ffb020"
LOCKED = "#b8630a"
# Only interface colours change; frames, media devices and paid sessions are untouched.
THEMES = {
    "Or & Ambre": ("#070B12", "#101C2E", "#FFFFFF", "#AABBD0", "#FFB020"),
    "Bleu Cobalt Pro": ("#060D17", "#0E1A2B", "#FFFFFF", "#A0B2C6", "#38BDF8"),
    "Émeraude Studio": ("#080E0D", "#0F1D1A", "#FFFFFF", "#A3C2BB", "#22C55E"),
}
BASE_COLORS = (BG, PANEL, FG, MUTED, ACCENT, GOLD)
BG, PANEL, FG, MUTED, ACCENT = THEMES["Bleu Cobalt Pro"]
GOLD = ACCENT


def theme_color(value):
    targets = (BG, PANEL, FG, MUTED, ACCENT, GOLD)
    return dict(zip(BASE_COLORS, targets)).get(value, value)


LOW_POINTS = 120  # 2 points/s : environ 60 s restantes
# Weechat Camera reste horizontale (son pilote étire toute autre forme) : on choisit seulement le cadrage.
FRAMING_LIVE = ["Image entière (bords flous)", "Plein cadre (sans bords)"]
FRAMING_VIDEO = FRAMING_LIVE
MOTION = ["Naturels (détails nets)", "Anti-scintillement"]
# Décor derrière l'avatar pendant l'appel : choisi avant de démarrer, fixé pour tout l'appel.
SCENES = [("avatar", "Décor de l'avatar"), ("room", "Mon décor réel")]
# Affiché avant chaque appel : ces réglages décident du naturel de l'avatar, et chaque seconde d'appel coûte des points.
CALL_TIPS = ("1. Lumière de face sur votre visage, jamais dans le dos.\n"
             "2. Caméra à hauteur des yeux, à environ 60 cm.\n"
             "3. Gestes calmes, comme dans un appel normal.\n"
             "4. Wi-Fi proche ou câble, téléchargements coupés.")
ORIENTATIONS = ["Paysage · 16:9", "Portrait · 9:16"]
# Décor de la vidéo transformée ; la valeur est celle attendue par le serveur.
SCENERY = {"Celui de la photo": "photo", "Celui de la vidéo": "video"}
CALL_USES = ["Appel ordinateur · WhatsApp / Messenger", "Appel téléphone · WhatsApp / Messenger", "Live vertical · TikTok / Facebook", "Live paysage · YouTube / Facebook"]
STREAM_TABS = [("avatars", "Avatars"), ("mine", "Mes avatars"), ("outfits", "Tenues"), ("backgrounds", "Décors"), ("effects", "Effets")]
# One colour per screen, so a viewer of a demonstration sees at once where they are.
PAGE_COLORS = {"visual": "#0b72ad", "voice": "#6d4fd8", "transform": "#a9520a", "stream": "#bd2f49", "studio": "#1f7a55"}
LOW_VOICE_POINTS = 300  # mode Voix & Traduction, 5 points/s : environ 60 s restantes
TRANSFORM_POINTS_PER_SECOND = 3  # affichage : le serveur seul fixe le prix débité


LIBRARY_WIDTH = 210   # onglets lisibles, sans sacrifier le grand aperçu central


def screen_size(width, height):
    """Plus grand écran 16:9 tenant dans la place disponible."""
    w = max(2, min(width, int(height * 16 / 9)))
    return w, max(2, min(height, int(w * 9 / 16 + 0.5)))


def btn(parent, text, cmd, **kw):
    background = theme_color(kw.pop("bg", ACCENT))
    return tk.Button(parent, text=text, command=cmd, bg=background, fg=BG if background == ACCENT else FG, relief="flat",
                     activebackground=ACCENT, activeforeground=BG, cursor="hand2",
                     font=(FONT, 10, "bold"), padx=kw.pop("padx", 14), pady=kw.pop("pady", 7), bd=0, **kw)


def drop_card(parent, title, hint, cmd):
    """Grande zone d'import : on voit tout de suite où déposer sa photo ou sa vidéo."""
    card = btn(parent, f"⬆  {title}\n{hint}", cmd, bg="#16263d", pady=18, padx=10, wraplength=270, justify="center")
    card.config(highlightthickness=2, highlightbackground=ACCENT)
    card.bind("<Configure>", lambda e: card.config(wraplength=max(100, e.width - 28)))
    return card


def lbl(parent, text="", fg=FG, size=10, bold=False, bg=PANEL, **kw):
    label = tk.Label(parent, text=text, bg=theme_color(bg), fg=theme_color(fg), font=(FONT, size, "bold" if bold else "normal"), **kw)
    if kw.get("wraplength"):
        limit = kw["wraplength"]
        parent.bind("<Configure>", lambda e: label.config(wraplength=max(80, min(limit, e.width - 24)))
                    if label.winfo_exists() and e.widget is parent else None, add="+")
    return label


class Subtitles:
    """Bandeau de sous-titres toujours visible, par-dessus l'application d'appel ; se déplace à la souris."""
    HIDE_AFTER = 9000

    def __init__(self, root):
        self.root, self.win, self.label, self.lines, self.timer, self.moved = root, None, None, [], None, False

    def _build(self):
        w = tk.Toplevel(self.root, bg="black")
        w.overrideredirect(True)
        w.attributes("-topmost", True)
        try:
            w.attributes("-alpha", 0.86)
        except tk.TclError:
            pass
        self.label = tk.Label(w, bg="black", fg="white", font=(FONT, 15, "bold"), justify="center",
                              wraplength=int(self.root.winfo_screenwidth() * 0.6), padx=18, pady=10)
        self.label.pack()
        grip = {}
        self.label.bind("<Button-1>", lambda e: grip.update(x=e.x, y=e.y))

        def drag(e):
            self.moved = True
            w.geometry(f"+{w.winfo_x() + e.x - grip.get('x', 0)}+{w.winfo_y() + e.y - grip.get('y', 0)}")
        self.label.bind("<B1-Motion>", drag)
        self.win = w

    def show(self, text):
        if self.win is None:
            self._build()
        self.lines = (self.lines + [text])[-2:]
        self.label.config(text="\n".join(self.lines))
        self.win.deiconify()
        if not self.moved:
            self.win.update_idletasks()
            x = (self.root.winfo_screenwidth() - self.win.winfo_reqwidth()) // 2
            y = self.root.winfo_screenheight() - self.win.winfo_reqheight() - 90
            self.win.geometry(f"+{max(0, x)}+{max(0, y)}")
        if self.timer:
            self.root.after_cancel(self.timer)
        self.timer = self.root.after(self.HIDE_AFTER, self.hide)

    def hide(self):
        if self.timer:
            self.root.after_cancel(self.timer)
            self.timer = None
        self.lines = []
        if self.win is not None:
            self.win.withdraw()


class App:
    def change_theme(self):
        global BG, PANEL, FG, MUTED, ACCENT, GOLD
        previous = (BG, PANEL, FG, MUTED, ACCENT, GOLD)
        BG, PANEL, FG, MUTED, ACCENT = THEMES[self.theme_choice.get()]
        GOLD = ACCENT
        mapping = dict(zip(previous, (BG, PANEL, FG, MUTED, ACCENT, GOLD)))

        def recolor(widget):
            try:
                old_bg = str(widget.cget("background"))
            except tk.TclError:
                old_bg = ""
            for option in ("background", "foreground", "activebackground", "activeforeground", "highlightbackground", "selectbackground", "selectforeground"):
                try:
                    value = str(widget.cget(option))
                    if value in mapping:
                        widget.configure(**{option: mapping[value]})
                except tk.TclError:
                    pass
            if old_bg == previous[4]:
                try:
                    widget.configure(foreground=BG, activeforeground=BG)
                except tk.TclError:
                    pass
            for child in widget.winfo_children():
                recolor(child)

        recolor(self.root)
        st = ttk.Style(self.root)
        st.configure("TNotebook", background=PANEL)
        st.configure("TNotebook.Tab", background=BG, foreground=MUTED)
        st.map("TNotebook.Tab", background=[("selected", ACCENT)], foreground=[("selected", BG)])
        st.configure("TCombobox", fieldbackground=PANEL, background=PANEL, foreground=FG, arrowcolor=FG)
        st.map("TCombobox", fieldbackground=[("readonly", PANEL)], foreground=[("readonly", FG)], selectbackground=[("readonly", PANEL)], selectforeground=[("readonly", FG)])
        self.root.option_add("*TCombobox*Listbox.background", PANEL)
        self.root.option_add("*TCombobox*Listbox.foreground", FG)
        self.root.option_add("*TCombobox*Listbox.selectBackground", ACCENT)
        self.root.option_add("*TCombobox*Listbox.selectForeground", BG)

    def __init__(self, root):
        self.root = root
        self.stop = threading.Event()
        self.worker = None
        self.face = None
        self.frame = None
        self.avatar = None       # photo choisie, affichée en grand dès le choix
        self.avatar_mask = None  # détourage préparé et vérifié, aperçu fixe uniquement
        self.mirror = None       # webcam réelle, affichée dans son cadre à gauche (avant et pendant l'appel), jamais envoyée
        self.selected = None     # avatar du catalogue choisi, entouré dans le carrousel
        self.library_buttons = {}
        self.mirror_stop = threading.Event()
        self.mirror_thread = None
        self.models = None
        self.video = None
        self.live_fill = True   # plein cadre par défaut : aucune bande sur les côtés pendant l'appel
        self.live_orientation = "landscape"
        self.live_smooth = False  # image reçue telle quelle : l'adoucissement efface une partie des cheveux et du grain de peau
        self.background = None
        self.page = "visual"
        self.preview_video = None
        self.transform_face = None
        self.transform_video = None
        self.catalogue = weechat_library.catalogue()
        self.library_generation = 0
        self.library_kind = "avatars"
        self.library_photos = []
        self.session = None
        self.account_profile = None
        self.account_photo = None
        self.license = False
        self.previewing = False
        self.fullscreen_window = None
        self.fullscreen_view = None
        self.streaming = 0        # nombre de destinations du direct en cours
        self.stream_video = None
        self.stream_still = None
        self.destinations = weechat_stream.load()
        self.source = None        # source du direct : camera, video, screen ou avatar
        self.live_stop = threading.Event()
        self.live_thread = None   # relais de l'avatar vers les réseaux, pendant le Swap Live
        self.platform_window = self.dest_list = self.chooser = None
        self.pass_state = None
        self.subtitles = Subtitles(root)
        self.caption_call = None
        self.voice_names = dict(weechat_voice.VOICES)
        self.voice_previews = {}
        self.preview_stop = threading.Event()
        self.dialog_call = None
        self.dialog_rows = {}
        self.dialog_turns = []
        self.voice_dialog = None
        root.title("Weechat")
        try:
            root.tk.call("tk", "scaling", root.winfo_fpixels("1i") / 72.0)
        except tk.TclError:
            pass
        root.configure(bg=BG)
        root.geometry("1440x900")
        root.minsize(920, 620)
        st = ttk.Style()
        st.theme_use("clam")
        st.configure("TNotebook", background=PANEL, borderwidth=0)
        st.configure("TNotebook.Tab", background=BG, foreground=MUTED, padding=(14, 8), font=(FONT, 10, "bold"))
        st.map("TNotebook.Tab", background=[("selected", ACCENT)], foreground=[("selected", BG)])

        # En-tête : logo + compte
        head = tk.Frame(root, bg=BG)
        head.pack(fill="x", padx=18, pady=(12, 6))
        tk.Label(head, text="W", bg=ACCENT, fg=BG, font=(FONT, 16, "bold"), width=2).pack(side="left")
        tk.Label(head, text="  Weechat", bg=BG, fg=FG, font=(FONT, 18, "bold")).pack(side="left")
        self.theme_choice = ttk.Combobox(head, values=list(THEMES), width=20, state="readonly")
        self.theme_choice.set("Bleu Cobalt Pro")
        self.theme_choice.pack(side="right", padx=(12, 0))
        self.theme_choice.bind("<<ComboboxSelected>>", lambda e: self.change_theme())
        self.change_theme()
        lbl(head, "Thème", bg=BG).pack(side="right")
        self.account = tk.Frame(head, bg=BG)
        self.account.pack(side="left", fill="x", expand=True, padx=(20, 0))

        body = tk.Frame(root, bg=BG)
        body.pack(fill="both", expand=True, padx=18, pady=6)

        nav = tk.Frame(body, bg=BG, width=210)
        self.navigation_panel = nav
        nav.pack(side="left", fill="y", padx=(0, 10))
        nav.pack_propagate(False)
        lbl(nav, "VOTRE ESPACE", bg=BG, fg=MUTED, size=9, bold=True).pack(anchor="w", pady=(12, 14))
        self.nav_buttons = {}
        for key, text in (("visual", "Swap Live\nVisuel"), ("voice", "Swap Live\nVoix &\nTraduction"),
                          ("transform", "Motion Transfer"), ("stream", "Weechat Streaming\nNouveau"),
                          ("studio", "Diffusion en\nboucle (appels)")):
            row = tk.Frame(nav, bg=BG)
            row.pack(fill="x", pady=3)
            tk.Frame(row, bg=PAGE_COLORS[key], width=5).pack(side="left", fill="y")
            b = btn(row, text, lambda k=key: self.select_page(k), bg=PANEL, justify="left", anchor="w")
            b.config(pady=10, padx=10, wraplength=0)
            b.pack(side="left", fill="x", expand=True)
            self.nav_buttons[key] = b
        btn(nav, "Aide", lambda: webbrowser.open(weechat_account.SITE + "/telecharger"), bg=PANEL).pack(side="bottom", fill="x", pady=8)

        right = tk.Frame(body, bg=PANEL, width=350)
        self.settings_panel = right
        right.pack(side="left", fill="y", padx=(0, 10))
        right.pack_propagate(False)
        self.page_title = lbl(right, "Swap Live Visuel", size=13, bold=True, wraplength=285, justify="left")
        self.page_title.pack(fill="x", padx=12, pady=(14, 4))
        self.page_title.config(anchor="w")
        self.page_rate = lbl(right, "2 points / seconde · sans voix traduite", fg=WARN, wraplength=285, justify="left")
        self.page_rate.pack(fill="x", padx=12, pady=(0, 4))
        self.page_rate.config(anchor="w")
        self.page_rate.bind("<Configure>", lambda e: self.page_rate.config(wraplength=max(120, e.width)))
        # Cadre de la vraie webcam : l'utilisateur se voit ici, l'avatar occupe le grand écran.
        self.cam_box = tk.Frame(right, bg="black", height=172)   # 16:9 sur toute la largeur du volet
        self.cam_box.pack_propagate(False)
        right.bind("<Configure>", lambda e: self.size_camera(e.width), add="+")
        self.cam_view = tk.Label(self.cam_box, bg="black", fg=MUTED, text="Votre caméra", font=(FONT, 9))
        self.cam_view.pack(fill="both", expand=True)
        self.cam_view.image = None
        self.cam_btn = btn(self.cam_box, "Activer ma caméra", self.check_camera, bg=ACCENT, padx=10, pady=5)
        self.cam_btn.place(relx=0.5, rely=0.5, anchor="center")
        nb = tk.Frame(right, bg=PANEL)
        self.settings_host = nb
        nb.pack(fill="both", expand=True)

        left = tk.Frame(body, bg=PANEL)
        left.pack(side="left", fill="both", expand=True)
        top = tk.Frame(left, bg=PANEL)
        top.pack(fill="x", padx=12, pady=(10, 4))
        # Ordre de placement = priorité quand la fenêtre est étroite : licence et plein écran restent visibles, l'état passe en dernier.
        # État de la licence à côté de l'écran : sans elle, ce bouton mène à l'achat ; rien ne démarre et rien n'est débité.
        self.license_btn = btn(top, "Activer Weechat Camera", self.activate_camera, bg=LOCKED, padx=8, pady=4)
        self.license_btn.pack(anchor="w", pady=(0, 4))
        tools = tk.Frame(top, bg=PANEL)
        self.preview_tools = tools
        tools.pack(fill="x")
        self.fullscreen_btn = btn(tools, "Plein écran", self.open_fullscreen, bg=ACCENT, padx=8, pady=4)
        self.fullscreen_btn.pack(side="right")
        self.wide_btn = btn(tools, "Vue large", self.toggle_wide, bg=PANEL, padx=8, pady=4)
        self.wide_btn.pack(side="right", padx=(0, 8))
        self.badge = lbl(tools, "● VEILLE", fg=MUTED, bold=True, size=9)
        self.badge.pack(side="right", padx=(0, 8))
        # Dedicated left workspace: settings, transient conversation, then the pinned action.
        self.voice_workspace = tk.Frame(nb, bg=PANEL)
        self.voice_bar = tk.Frame(self.voice_workspace, bg=PANEL)
        self.voice_bar.pack(fill="x", padx=10, pady=(0, 4))
        names = list(weechat_voice.LANGUAGES.values())
        boxes = []
        for index, (text, values, first) in enumerate((("Ma langue", names, weechat_voice.LANGUAGES["fr"]),
                                    ("Interlocuteur", names, weechat_voice.LANGUAGES["en"]),
                                    ("Voix de l’avatar", list(self.voice_names), next(iter(self.voice_names))))):
            cell = tk.Frame(self.voice_bar, bg=PANEL)
            cell.grid(row=index // 2, column=index % 2, sticky="ew", padx=2, pady=2)
            self.voice_bar.columnconfigure(index % 2, weight=1, uniform="langs")
            lbl(cell, text, fg=MUTED, size=8, bold=True, wraplength=140, justify="left").pack(anchor="w")
            box = ttk.Combobox(cell, values=values, state="readonly", width=10)
            box.set(first)
            box.pack(fill="x", pady=(1, 0))
            boxes.append(box)
        self.speak, self.hear, self.voice = boxes
        btn(self.voice_bar, "Écouter les voix", self.choose_natural_voice, bg="#33406a", padx=4, pady=3).grid(row=1, column=1, sticky="ew", padx=2)
        self.voice_box = tk.Frame(self.voice_workspace, bg=PANEL)
        self.conversation = tk.Frame(self.voice_workspace, bg=BG)
        
        title_row = tk.Frame(self.conversation, bg=BG)
        title_row.pack(fill="x", padx=6, pady=4)
        lbl(title_row, "ÉCHANGE", bg=BG, bold=True, size=8).pack(side="left")
        clear_btn = btn(title_row, "Effacer", self.clear_conversation, bg=PANEL, padx=5, pady=1)
        clear_btn.config(font=(FONT, 8, "bold"))
        clear_btn.pack(side="right")
        self.personalize_btn = btn(title_row, "Personnaliser", self.personalize_dialog, bg=PANEL, padx=5, pady=1)
        self.personalize_btn.pack(side="right", padx=3)
        self.personalize_btn.config(font=(FONT, 8, "bold"))
        self.dialog_names = {"me": "Moi", "other": "Interlocuteur"}
        self.dialog_text = tk.Text(self.conversation, bg=BG, fg=FG, font=(FONT, 10), wrap="word", height=6,
                                   relief="flat", state="disabled", padx=8, pady=6, takefocus=True)
        dialog_scroll = ttk.Scrollbar(self.conversation, command=self.dialog_text.yview)
        dialog_scroll.pack(side="right", fill="y")
        self.dialog_text.config(yscrollcommand=dialog_scroll.set)
        self.dialog_text.pack(fill="both", expand=True)
        self.dialog_text.tag_configure("me", foreground=FG, background=PANEL, justify="right", spacing1=2, spacing3=3)
        self.dialog_text.tag_configure("other", foreground=FG, background=PANEL, justify="left", spacing1=2, spacing3=3)
        self.dialog_text.tag_configure("me_name", foreground=SUCCESS, font=(FONT, 10, "bold"))
        self.dialog_text.tag_configure("other_name", foreground=ACCENT, font=(FONT, 10, "bold"))
        self.dialog_text.tag_configure("translation", font=(FONT, 10, "bold"))
        self.dialog_text.tag_configure("hint", foreground=MUTED)
        self.dialog_text.bind("<Configure>", self.size_dialog)
        self.clear_conversation()
        # The horizontal library sits below the entire preview, never beside the avatar.
        self.library_open = False
        self.library_column = tk.Frame(left, bg=PANEL, height=66)
        self.library_column.pack(side="bottom", fill="x", padx=12, pady=(6, 8))
        self.library_column.pack_propagate(False)
        stage = tk.Frame(left, bg=PANEL)
        self.stage = stage
        stage.pack(fill="both", expand=True)
        # L'écran garde la forme de Weechat Camera (16:9) : l'image le remplit, sans bandes noires autour.
        holder = tk.Frame(stage, bg=PANEL)
        holder.pack(side="left", fill="both", expand=True, padx=12, pady=6)
        holder.pack_propagate(False)
        screen = tk.Frame(holder, bg="black")
        self.preview_holder, self.preview_screen = holder, screen
        holder.bind("<Configure>", lambda e: self.resize_preview())
        self.view = tk.Label(screen, bg="black", fg=MUTED, text="Choisissez un avatar dans la bibliothèque", font=(FONT, 11), bd=0, padx=0, pady=0)
        self.view.pack(fill="both", expand=True)
        self.view.bind("<Double-Button-1>", lambda e: self.open_fullscreen())
        self.preview_controls = tk.Frame(left, bg=PANEL)
        self.preview_controls.pack(fill="x", padx=12)
        self.ready = tk.Label(self.preview_controls, text="✦ Avatar prêt", bg="#0b1220", fg=FG, font=(FONT, 10, "bold"), padx=6, pady=2)
        # Les commandes restent hors de l’image, quel que soit son format.
        self.scene = tk.StringVar(value="avatar")
        self.background_name = None
        self.live_resolution = "720p"
        self.scene_btn = tk.Button(self.preview_controls, command=self.toggle_scene, bg="#0b1220", fg=FG, relief="flat", bd=0, cursor="hand2",
                                   activebackground=ACCENT, activeforeground=BG, font=(FONT, 9, "bold"), padx=10, pady=5)
        self.scene_btn.pack(side="right")
        self.ready.bind("<Configure>", lambda e: self.ready.config(wraplength=max(100, e.width - 28)))
        self.scene_preview = tk.Label(left, bg="#0b1220", fg=FG, font=(FONT, 9), compound="left", padx=5, pady=5)
        self.status = lbl(left, "L'avatar s'affiche dès votre choix. Ses mouvements commencent après Démarrer.",
                          fg=WARN, bold=True, wraplength=500, justify="left")
        self.status.pack(fill="x", padx=12, pady=(4, 2))
        self.status.bind("<Configure>", lambda e: self.status.config(wraplength=max(120, e.width - 8)))
        self.camera_hint = lbl(left, "Dans votre application d'appel, choisissez « Weechat Camera ». Votre vraie caméra, à gauche, reste privée : seul l'avatar est envoyé.",
                               fg=MUTED, wraplength=500, justify="left", size=9)
        self.camera_hint.pack(fill="x", padx=12, pady=(0, 2))
        self.camera_hint.bind("<Configure>", lambda e: self.camera_hint.config(wraplength=max(120, e.width - 8)))
        self.build_library(self.library_column)

        live_tab = tk.Frame(nb, bg=PANEL)
        self.live_tab = live_tab
        live_tab.pack(fill="both", expand=True)
        self.btn = btn(nb, "2. Démarrer le Swap Live", self.toggle, bg=OK)
        self.btn.pack(side="bottom", fill="x", padx=10, pady=4, in_=nb)
        scroll = tk.Canvas(live_tab, bg=PANEL, highlightthickness=0, width=280)
        bar = ttk.Scrollbar(live_tab, orient="vertical", command=scroll.yview)
        bar.pack(side="right", fill="y")
        scroll.pack(fill="both", expand=True)
        scroll.configure(yscrollcommand=bar.set)
        live = tk.Frame(scroll, bg=PANEL)
        window = scroll.create_window(0, 0, window=live, anchor="nw")
        live.bind("<Configure>", lambda e: scroll.configure(scrollregion=scroll.bbox("all")))
        scroll.bind("<Configure>", lambda e: scroll.itemconfigure(window, width=e.width))
        def wheel(e):
            if str(e.widget).startswith(str(live)):
                scroll.yview_scroll(-1 if e.delta > 0 or getattr(e, "num", None) == 4 else 1, "units")
        root.bind_all("<MouseWheel>", wheel, add="+")
        root.bind_all("<Button-4>", wheel, add="+")
        root.bind_all("<Button-5>", wheel, add="+")
        tips = tk.Frame(live, bg=GOLD)
        tips.pack(fill="x", padx=10, pady=(10, 0))
        lbl(tips, "AVANT DE DÉMARRER", bg=GOLD, fg="#1a1204", size=9, bold=True).pack(anchor="w", padx=10, pady=(8, 0))
        lbl(tips, "Lumière de face · caméra à hauteur des yeux\nGestes calmes · connexion stable", bg=GOLD, fg="#1a1204", size=9,
            wraplength=255, justify="left").pack(fill="x", padx=10, pady=5)
        btn(tips, "Voir les 4 conseils", lambda: messagebox.showinfo("Avant de démarrer", CALL_TIPS +
            "\n\nChaque seconde d'appel consomme des points : réglez d'abord, démarrez ensuite."),
            bg=GOLD, padx=6, pady=4).pack(anchor="w", padx=10, pady=(0, 6))
        self.mode_hint = lbl(live, "", fg=MUTED, wraplength=285, justify="left")
        self.mode_hint.pack(anchor="w", padx=10, pady=(10, 0))
        self.live_intro = lbl(live, "1. Choisissez votre avatar  2. Votre webcam  3. Démarrez, puis sélectionnez la caméra indiquée sous l’aperçu dans votre application d'appel.", fg=MUTED, wraplength=285, justify="left")
        self.live_intro.pack(anchor="w", padx=10, pady=(12, 8))
        drop_card(live, "1. Choisir la photo de l'avatar", "JPG, PNG ou WebP · ajoutée à « Mes avatars »", self.pick).pack(fill="x", padx=10, pady=6)
        self.face_lbl = lbl(live, "Aucune photo choisie", fg=MUTED, wraplength=285, justify="left")
        self.face_lbl.pack(anchor="w", padx=10)
        row = tk.Frame(live, bg=PANEL)
        row.pack(fill="x", padx=10, pady=10)
        lbl(row, "Webcam :").pack(side="left")
        self.cam = ttk.Combobox(row, values=["auto", "0", "1", "2", "3"], width=6, state="readonly")
        self.cam.set("auto")
        self.cam.pack(side="left", padx=6)
        self.cam.bind("<<ComboboxSelected>>", lambda e: self.reset_check())
        self.check_btn = self.cam_btn  # un seul bouton, dans le cadre de la caméra
        self.check_lbl = lbl(live, "Webcam non vérifiée : faites le test avant de démarrer.", fg=WARN,
                             wraplength=285, justify="left")
        self.check_lbl.pack(anchor="w", padx=10, pady=(0, 6))
        self.scene_lbl = lbl(live, "", wraplength=285, justify="left")
        self.scene_lbl.pack(anchor="w", padx=10)
        lbl(live, "Changez-le avec le bouton en bas à droite de l'aperçu, avant de démarrer : le choix vaut pour tout l'appel.", fg=MUTED, wraplength=285, justify="left", size=9).pack(anchor="w", padx=10, pady=(0, 8))
        self.show_scene()
        self.advanced_btn = btn(live, "▸  Réglages de l’image (qualité, tenue, cadrage)", self.toggle_advanced, bg=PANEL, anchor="w")
        self.advanced = tk.Frame(live, bg=PANEL)
        row = tk.Frame(self.advanced, bg=PANEL)
        row.pack(fill="x", padx=10, pady=(2, 4))
        lbl(row, "Qualité :").pack(side="left")
        self.quality = ttk.Combobox(row, values=["HD · 720p", "Full HD · 1080p"], width=18, state="readonly")
        self.quality.current(0)
        self.quality.pack(side="left", padx=6)
        self.quality.bind("<<ComboboxSelected>>", lambda e: self.change_quality())
        lbl(self.advanced, "Full HD : plus de détails si le flux et la connexion le permettent. WhatsApp peut réduire la qualité. Même tarif de points.",
            fg=MUTED, wraplength=265, justify="left", size=9).pack(anchor="w", padx=10, pady=(0, 8))
        self.decor_thumb = tk.Label(self.advanced, bg=PANEL)
        self.decor_thumb.pack(anchor="w", padx=10)
        self.decor_hint = lbl(self.advanced, "Bibliothèque → Arrière-plans : choisissez le décor du prochain appel. Avatar et décor sont envoyés au service au démarrage ; le résultat apparaît alors.",
                              fg=MUTED, wraplength=265, justify="left", size=9)
        self.decor_hint.pack(anchor="w", padx=10, pady=(0, 8))
        # Tenue : une image de vêtement envoyée avec l'avatar à l'ouverture de l'appel ; rien n'est gardé après l'appel.
        lbl(self.advanced, "Tenue de l'avatar :").pack(anchor="w", padx=10)
        row = tk.Frame(self.advanced, bg=PANEL)
        row.pack(fill="x", padx=10, pady=(2, 2))
        self.outfit = self.outfit_id = None
        self.outfit_category = "all"
        self.outfit_btn = btn(row, "Importer une tenue…", self.pick_outfit, bg="#33406a")
        self.outfit_btn.config(padx=8, pady=3)
        self.outfit_btn.pack(side="left")
        self.outfit_drop = btn(row, "Retirer", self.drop_outfit, bg="#33406a")
        self.outfit_drop.config(padx=8, pady=3)
        self.outfit_lbl = lbl(self.advanced, "Tenue de la photo d'avatar.", fg=MUTED, wraplength=285, justify="left")
        self.outfit_lbl.pack(anchor="w", padx=10)
        lbl(self.advanced, "Photo nette de vêtement. Décor importé OU tenue importée par appel (pas les deux). Vous gardez les vêtements de l’avatar avec un décor importé. Aucun point en plus.", fg=MUTED, wraplength=285, justify="left", size=9).pack(anchor="w", padx=10, pady=(0, 8))
        row = tk.Frame(self.advanced, bg=PANEL)
        row.pack(fill="x", padx=10, pady=(0, 8))
        lbl(row, "Cadrage :").pack(anchor="w")
        self.live_fit = ttk.Combobox(row, values=FRAMING_LIVE, width=22, state="readonly")
        self.live_fit.set(FRAMING_LIVE[1])
        self.live_fit.pack(fill="x")
        self.live_fit.bind("<<ComboboxSelected>>", lambda e: self.change_live_framing())
        row = tk.Frame(live, bg=PANEL)
        row.pack(fill="x", padx=10, pady=(0, 8))
        lbl(row, "Format :").pack(anchor="w")
        self.live_format = ttk.Combobox(row, values=ORIENTATIONS, width=22, state="readonly")
        self.live_format.set(ORIENTATIONS[0])
        self.live_format.pack(fill="x")
        self.live_format.bind("<<ComboboxSelected>>", lambda e: self.change_live_format())
        row = tk.Frame(live, bg=PANEL)
        row.pack(fill="x", padx=10, pady=(0, 8))
        lbl(row, "Utilisation :").pack(anchor="w")
        self.live_use = ttk.Combobox(row, values=CALL_USES, state="readonly", width=34)
        self.live_use.current(0)
        self.live_use.pack(fill="x")
        self.live_use.bind("<<ComboboxSelected>>", lambda e: self.apply_use("live"))
        row = tk.Frame(self.advanced, bg=PANEL)
        row.pack(fill="x", padx=10, pady=(0, 8))
        lbl(row, "Mouvements :").pack(anchor="w")
        self.live_motion = ttk.Combobox(row, values=MOTION, width=22, state="readonly")
        self.live_motion.set(MOTION[0])
        self.live_motion.pack(fill="x")
        self.live_motion.bind("<<ComboboxSelected>>", lambda e: setattr(self, "live_smooth", self.live_motion.current() == 1))
        self.advanced_btn.pack(fill="x", padx=10, pady=(4, 4))
        lbl(live, "Paysage : appel sur ordinateur. Portrait : appel sur téléphone ou live vertical. Plein cadre recadre sans étirer. Le cadrage final dépend aussi de l'application du correspondant.", fg=MUTED, wraplength=285, justify="left", size=9).pack(anchor="w", padx=10, pady=(0, 6))
        # The navigation selects the mode; it cannot be changed while a call is running.
        self.mode = tk.StringVar(value="visual")
        self.voice_actions = tk.Frame(self.voice_box, bg=PANEL)
        self.voice_actions.pack(fill="x")
        self.voice_tools_btn = btn(self.voice_actions, "Voix…", self.toggle_voice_tools, bg=PANEL, padx=4, pady=2)
        self.voice_tools_btn.pack(side="left")
        self.voice_tools = tk.Frame(self.voice_box, bg=PANEL)
        r = tk.Frame(self.voice_tools, bg=PANEL)
        r.pack(fill="x")
        self.import_btn = btn(r, "Importer ma voix…", self.import_voice, bg="#33406a", padx=6, pady=3)
        self.import_btn.pack(side="left")
        self.drop_btn = btn(r, "Supprimer", self.drop_voice, bg="#33406a", padx=6, pady=3)
        # Same four tips as the visual screen, one click away so the exchange keeps its room.
        btn(r, "Conseils", lambda: messagebox.showinfo("Avant de démarrer", CALL_TIPS +
            "\n\nChaque seconde d'appel consomme des points : réglez d'abord, démarrez ensuite."),
            bg=GOLD, padx=6, pady=3).pack(side="right")
        self.own_lbl = lbl(self.voice_tools, "30 s minimum · une seule personne", fg=MUTED, size=9, wraplength=260, justify="left", anchor="w")
        self.own_lbl.pack(fill="x", pady=(2, 0))
        self.captions = tk.BooleanVar(value=False)
        self.caption_check = tk.Checkbutton(self.voice_box, text="Traduire ses réponses pour moi", variable=self.captions,
                       command=self.caption_consent, bg=PANEL, fg=FG, selectcolor=BG, activebackground=PANEL,
                       activeforeground=FG, font=(FONT, 9), anchor="w", wraplength=260, justify="left")
        self.caption_check.pack(fill="x")
        r = self.voice_actions
        btn(r, "Guide", self.show_voice_guide, bg=PANEL, padx=6, pady=2).pack(side="right")
        self.cable_status = tk.Label(r, text="VB-CABLE : à vérifier", bg=theme_color(PANEL), fg=theme_color(WARN), font=(FONT, 8), anchor="w")
        self.cable_status.pack(side="left", fill="x", expand=True)

        diff = tk.Frame(nb, bg=PANEL)
        self.studio_tab = diff
        # Reserve the footer before the scroll area: balances and action cannot be pushed out.
        studio_footer = tk.Frame(diff, bg=PANEL)
        studio_footer.pack(side="bottom", fill="x")
        self.studio_balance_lbl = lbl(studio_footer, "Diffusion en boucle : chargement…", fg=MUTED, wraplength=295, justify="left")
        self.studio_balance_lbl.pack(side="bottom", anchor="w", padx=10, pady=(2, 8))
        self.studio_btn = btn(studio_footer, "Diffuser en boucle", self.toggle_studio, bg=OK)
        self.studio_btn.pack(side="bottom", fill="x", padx=10, pady=4)
        self.preview_btn = btn(studio_footer, "Aperçu avec le son (gratuit)", self.toggle_preview, bg="#33406a")
        self.preview_btn.pack(side="bottom", fill="x", padx=10, pady=4)
        lbl(studio_footer, "Appels : « CABLE Input » ici, micro « CABLE Output » dans l'application. Écoute : casque par défaut dans Windows.",
            fg=MUTED, wraplength=295, justify="left").pack(side="bottom", anchor="w", padx=10, pady=6)
        self.listen = tk.BooleanVar(value=True)
        tk.Checkbutton(studio_footer, text="Entendre aussi le son sur ce PC", variable=self.listen, bg=PANEL, fg=FG,
                       selectcolor=BG, activebackground=PANEL, activeforeground=FG, font=(FONT, 10),
                       anchor="w").pack(side="bottom", fill="x", padx=10, pady=(4, 0))
        outs = weechat_audio.outputs() + ["Couper le son"]
        self.audio_out = tk.StringVar(value=outs[0])
        om = tk.OptionMenu(studio_footer, self.audio_out, *outs)
        om.config(bg=BG, fg=FG, relief="flat", highlightthickness=0)
        om.pack(side="bottom", fill="x", padx=10)
        lbl(studio_footer, "Son de la vidéo :").pack(side="bottom", anchor="w", padx=10, pady=(10, 2))
        studio_settings = self.scroll_settings(diff)
        lbl(studio_settings, "Diffuse une vidéo (MP4) en boucle dans Weechat Camera, avec son. L'aperçu vous montre l'image et le son ici, sans rien diffuser.",
            fg=MUTED, wraplength=295, justify="left").pack(anchor="w", padx=10, pady=(12, 8))
        drop_card(studio_settings, "Choisir une vidéo", "MP4 à diffuser en boucle", self.pick_video).pack(fill="x", padx=10, pady=6)
        self.video_lbl = lbl(studio_settings, "Aucune vidéo choisie", fg=MUTED, wraplength=295, justify="left")
        self.video_lbl.pack(anchor="w", padx=10)
        self.video_tip = lbl(studio_settings, "Appel sur ordinateur : vidéo horizontale 16:9, 1280×720 ou plus, MP4.",
                             fg=WARN, wraplength=295, justify="left")
        self.video_tip.pack(anchor="w", padx=10, pady=(4, 0))
        for text, values, name in (("Cadrage :", FRAMING_VIDEO, "video_fit"), ("Netteté :", list(weechat_studio.SIZES), "video_size")):
            r = tk.Frame(studio_settings, bg=PANEL)
            r.pack(fill="x", padx=10, pady=(6, 0))
            lbl(r, text).pack(side="left")
            box = ttk.Combobox(r, values=values, width=26, state="readonly")
            box.set(values[0])
            box.pack(side="right")
            setattr(self, name, box)
        lbl(studio_settings, "Image floue en appel ? Essayez l'autre netteté.", fg=MUTED, wraplength=295, justify="left").pack(anchor="w", padx=10, pady=(4, 0))

        tr = tk.Frame(nb, bg=PANEL)
        self.transform_tab = tr
        transform_settings = self.scroll_settings(tr)
        lbl(transform_settings, "Motion Transfer : le personnage de votre photo remplace entièrement la personne de la vidéo "
                "(visage, corps, tenue). Il reprend ses mouvements et ses paroles ; la voix reste celle de la vidéo.", fg=MUTED, wraplength=295,
            justify="left").pack(anchor="w", padx=10, pady=(12, 4))
        lbl(transform_settings, f"Vidéo MP4 de 15 secondes maximum · {TRANSFORM_POINTS_PER_SECOND} points par seconde · remboursé automatiquement en cas d'échec. "
                "Le résultat est enregistré sur le Bureau, prêt à diffuser.",
            fg=WARN, wraplength=295, justify="left").pack(anchor="w", padx=10, pady=(0, 8))
        self.transform_photo_card = drop_card(transform_settings, "Choisir la photo du personnage", "Portrait net · JPG, PNG ou WebP", self.pick_transform_photo)
        self.transform_photo_card.pack(fill="x", padx=10, pady=6)
        self.transform_photo_lbl = lbl(transform_settings, "Aucune photo choisie", fg=MUTED, wraplength=285)
        self.transform_photo_lbl.pack(anchor="w", padx=10)
        drop_card(transform_settings, "Choisir la vidéo (15 s max)", "Vidéo de référence MP4", self.pick_transform_video).pack(fill="x", padx=10, pady=6)
        self.transform_video_lbl = lbl(transform_settings, "Aucune vidéo choisie", fg=MUTED, wraplength=285)
        self.transform_video_lbl.pack(anchor="w", padx=10)
        lbl(transform_settings, "Décor du résultat").pack(anchor="w", padx=10, pady=(8, 0))
        self.transform_scenery = ttk.Combobox(transform_settings, values=list(SCENERY), state="readonly", width=28)
        self.transform_scenery.current(0)
        self.transform_scenery.pack(anchor="w", padx=10)
        self.transform_cost = lbl(transform_settings, "Coût : choisissez votre vidéo", fg=WARN, wraplength=285)
        self.transform_cost.pack(anchor="w", padx=10, pady=8)
        lbl(transform_settings, "Qualité : 720p · traitement en ligne. Aucun rendu réel n'a encore été validé sur ce PC.", fg=MUTED, wraplength=285, justify="left").pack(anchor="w", padx=10, pady=4)
        self.transform_btn = btn(tr, "Lancer la transformation", self.toggle_transform, bg=OK)
        self.transform_btn.pack(side="bottom", fill="x", padx=10, pady=10, before=transform_settings.master)

        row = tk.Frame(studio_settings, bg=PANEL)
        row.pack(fill="x", padx=10, pady=(6, 0))
        lbl(row, "Format :").pack(side="left")
        self.video_format = ttk.Combobox(row, values=ORIENTATIONS, width=26, state="readonly")
        self.video_format.set(ORIENTATIONS[0])
        self.video_format.pack(side="right")
        self.video_format.bind("<<ComboboxSelected>>", lambda e: self.update_video_preview())
        self.video_fit.bind("<<ComboboxSelected>>", lambda e: self.update_video_preview())
        self.video_size.bind("<<ComboboxSelected>>", lambda e: self.update_video_preview())
        self.video_fit.current(1)
        screen.bind("<Configure>", lambda e: self.refresh())
        row = tk.Frame(studio_settings, bg=PANEL)
        row.pack(fill="x", padx=10, pady=4)
        lbl(row, "Utilisation :").pack(anchor="w")
        self.video_use = ttk.Combobox(row, values=CALL_USES, state="readonly", width=34)
        self.video_use.current(0)
        self.video_use.pack(fill="x")
        self.video_use.bind("<<ComboboxSelected>>", lambda e: self.apply_use("video"))
        lbl(studio_settings, "Portrait : appel sur téléphone ou live vertical. Paysage : ordinateur. Plein cadre remplit sans étirer, en coupant les côtés si nécessaire. La durée reste limitée à votre temps de boucle (Pass Weechat Streaming).", fg=MUTED, wraplength=285, justify="left", size=9).pack(anchor="w", padx=10, pady=8)
        self.build_stream(nb)
        root.bind("<Configure>", lambda e: self.layout_widths() if e.widget is root else None, add="+")
        self.select_page("visual")
        root.protocol("WM_DELETE_WINDOW", self.close)
        self.render_account()
        self.refresh()
        threading.Thread(target=self._restore, daemon=True).start()

    VOICE_GUIDE = (
            "1. Installez VB-CABLE depuis son site officiel : extrayez le téléchargement, lancez l’installateur "
            "en administrateur, puis redémarrez le PC. Il s’installe séparément de Weechat.\n\n"
            "2. Dans Windows, gardez votre vrai micro comme entrée par défaut. Choisissez votre casque comme "
            "sortie par défaut, jamais CABLE Input.\n\n"
            "3. Ci-dessous, choisissez « Ma langue », « Mon interlocuteur » et une voix féminine, masculine ou importée "
            "avec autorisation. Choisissez aussi votre avatar et son décor, puis démarrez le Swap Live.\n\n"
            "4. Dans l’application d’appel sur ce PC : caméra = Weechat Camera Portrait en portrait, Weechat Camera en paysage ; micro = CABLE Output "
            "(VB-Audio Virtual Cable), pas votre vrai micro ; haut-parleurs = le même casque que dans Windows.\n\n"
            "5. Weechat envoie automatiquement la voix traduite dans CABLE Input. Aucun choix de sortie n’est "
            "nécessaire ici. Faites un appel court avec une personne consentante pour vérifier image et traduction.\n\n"
            "6. Pour lire les réponses traduites, cochez « Traduire ses réponses pour moi » avant de démarrer : elles s’affichent dans « Échange en direct » et par-dessus votre appel. Arrêtez le Swap Live "
            "à la fin de l’appel.\n\n"
            "Ces réglages nécessitent une application qui permet de choisir sa caméra et son micro ; "
            "ils ne garantissent pas la compatibilité de tous les réseaux sociaux. La traduction peut avoir un délai : "
            "les lèvres suivent vos mouvements, pas les syllabes traduites.")

    def show_voice_guide(self):
        """Le mode d'emploi complet dans sa fenêtre : le volet reste lisible."""
        d = tk.Toplevel(self.root)
        d.title("Weechat — Voix & Traduction")
        d.configure(bg=PANEL)
        lbl(d, "Voix & Traduction : avant votre appel", size=12, bold=True).pack(anchor="w", padx=20, pady=(16, 6))
        lbl(d, self.VOICE_GUIDE, fg=MUTED, wraplength=560, justify="left").pack(anchor="w", padx=20)
        btn(d, "Fermer", d.destroy).pack(pady=14)
        self.voice_guide_window = d

    # ---------- Weechat Streaming : vos lives sur les réseaux ----------
    def build_stream(self, host):
        """Volet de gauche : image de référence, avatars, décors, tenues, effets et scène à appliquer."""
        tab = tk.Frame(host, bg=PANEL)
        self.stream_tab = tab
        footer = tk.Frame(tab, bg=PANEL)
        footer.pack(side="bottom", fill="x")
        self.pass_lbl = lbl(footer, "Diffusion en direct : connectez-vous", fg=MUTED, size=9, wraplength=300, justify="left")
        self.pass_lbl.pack(side="bottom", anchor="w", padx=10, pady=(2, 8))
        btn(footer, "Guide de diffusion", self.open_platforms, bg="#33406a", pady=4).pack(side="bottom", fill="x", padx=10, pady=2)
        self.apply_btn = btn(footer, "Appliquer la scène · 2 points/s", self.apply_scene, bg=OK)
        self.apply_btn.pack(side="bottom", fill="x", padx=10, pady=(2, 4))
        self.scene_summary = lbl(footer, "", fg=MUTED, size=9, wraplength=300, justify="left")
        self.scene_summary.pack(side="bottom", anchor="w", padx=10, pady=(4, 0))
        self.reference_card = drop_card(tab, "Ajouter une image de référence", "Ajoutée à « Mes avatars »", self.pick)
        self.reference_card.config(pady=10)
        self.reference_card.pack(fill="x", padx=10, pady=(0, 8))
        tabs = tk.Frame(tab, bg=PANEL)
        tabs.pack(fill="x", padx=10)
        self.tabs_row = tabs
        self.tab_buttons = {}
        for index, (key, text) in enumerate(STREAM_TABS):
            tabs.columnconfigure(index % 3, weight=1, uniform="tabs")
            b = btn(tabs, text, lambda k=key: self.show_tab(k), bg=BG, padx=2, pady=6)
            b.config(font=(FONT, 9, "bold"))
            b.grid(row=index // 3, column=index % 3, sticky="ew", padx=2, pady=2)
            self.tab_buttons[key] = b
        self.grid_area = self.scroll_settings(tab)
        self.scene_photos, self.scene_generation, self.stream_tab_name = [], 0, "avatars"
        self.build_live_controls()

    def build_live_controls(self):
        """Autour du grand écran : destinations, lancement du direct, choix de la source et réglages."""
        self.live_top = tk.Frame(self.stage.master, bg=PANEL)
        self.platforms_btn = btn(self.live_top, "Plateformes ▾", self.open_platforms, bg="#33406a", padx=10, pady=4)
        self.platforms_btn.pack(side="left")
        self.stream_btn = btn(self.live_top, "Lancer le live", self.toggle_stream, bg=OK, padx=12, pady=4)
        self.stream_btn.pack(side="left", padx=8)
        self.source_btn = btn(self.live_top, "Changer de source", lambda: self.set_source(None), bg=PANEL, padx=8, pady=4)
        self.source_btn.pack(side="right")

        self.chooser = tk.Frame(self.preview_holder, bg="#0b1220", padx=18, pady=14)
        lbl(self.chooser, "Choisissez une source", size=13, bold=True, bg="#0b1220").pack(pady=(0, 8))
        btn(self.chooser, "Activer la caméra", lambda: self.set_source("camera"), pady=6).pack(fill="x", pady=2)
        btn(self.chooser, "Importer une vidéo", self.pick_stream_video, bg="#33406a", pady=6).pack(fill="x", pady=2)
        btn(self.chooser, "Partager l’écran du PC", lambda: self.set_source("screen"), bg="#33406a", pady=6).pack(fill="x", pady=2)
        lbl(self.chooser, "Choisir la webcam", fg=MUTED, size=9, bg="#0b1220").pack(anchor="w", pady=(8, 0))
        self.stream_source = ttk.Combobox(self.chooser, values=[], width=26, state="readonly")
        self.stream_source.pack(fill="x")
        self.stream_source.bind("<<ComboboxSelected>>", lambda e: self.choose_webcam())

        self.live_bar = tk.Frame(self.stage.master, bg=PANEL)
        boxes = []
        for column, (text, values) in enumerate((("Micro", [weechat_stream.NO_MIC]), ("Format", ORIENTATIONS),
                                                 ("Netteté", list(weechat_stream.QUALITY)),
                                                 ("Cadrage", [FRAMING_LIVE[1], "Image entière (bordures)"]))):
            self.live_bar.columnconfigure(column, weight=1, uniform="live")
            cell = tk.Frame(self.live_bar, bg=PANEL)
            cell.grid(row=0, column=column, sticky="ew", padx=3)
            lbl(cell, text, fg=MUTED, size=9, bold=True).pack(anchor="w")
            box = ttk.Combobox(cell, values=values, state="readonly", width=10)
            box.set(values[0])
            box.pack(fill="x", pady=(2, 0))
            boxes.append(box)
        self.stream_mic, self.stream_format, self.stream_quality, self.stream_fit = boxes
        for box in (self.stream_format, self.stream_quality, self.stream_fit):
            box.bind("<<ComboboxSelected>>", lambda e: self.update_stream_still())
        self.set_devices([], [])
        self.show_tab("avatars", load=False)

    def show_tab(self, key, load=True):
        self.stream_tab_name = key
        # La grande zone d'import reste sur « Avatars » ; les autres onglets gardent toute la hauteur pour leurs vignettes.
        if key == "avatars":
            self.reference_card.pack(fill="x", padx=10, pady=(0, 8), before=self.tabs_row)
        else:
            self.reference_card.pack_forget()
        for name, button in self.tab_buttons.items():
            button.config(bg=ACCENT if name == key else BG, fg=BG if name == key else FG)
        if not load:
            return
        self.scene_generation += 1
        for widget in self.grid_area.winfo_children():
            widget.destroy()
        self.scene_photos = []
        area = self.grid_area
        if key == "avatars":
            self.picture_grid(area, self.catalogue["avatars"], "avatars")
        elif key == "backgrounds":
            row = tk.Frame(area, bg=PANEL)
            row.pack(fill="x", padx=8, pady=6)
            for value, text in (("avatar", "Décor de l’avatar"), ("room", "Mon décor réel")):
                b = btn(row, text, lambda v=value: self.choose_scene(v), bg="#33406a", padx=6, pady=3)
                b.config(font=(FONT, 9, "bold"))
                b.pack(side="left", padx=2)
            self.picture_grid(area, self.catalogue["backgrounds"], "backgrounds")
        elif key == "mine":
            drop_card(area, "Ajouter un avatar", "Gardé sur ce PC, prêt à réutiliser", self.pick).pack(fill="x", padx=10, pady=8)
            mine = weechat_library.imports("avatars")
            if mine:
                self.picture_grid(area, mine, "avatars")
            else:
                lbl(area, "Vos photos importées apparaîtront ici.", fg=MUTED, wraplength=285, justify="left").pack(anchor="w", padx=10)
        elif key == "outfits":
            row = tk.Frame(area, bg=PANEL)
            row.pack(fill="x", padx=10, pady=(8, 4))
            btn(row, "Importer une tenue…", self.pick_outfit, pady=6).pack(side="left")
            btn(row, "Tenue d’origine", self.drop_outfit, bg="#33406a", pady=6).pack(side="left", padx=6)
            chips = tk.Frame(area, bg=PANEL)
            chips.pack(fill="x", padx=8, pady=4)
            for index, (value, text) in enumerate(weechat_library.OUTFIT_NAMES.items()):
                chips.columnconfigure(index % 3, weight=1, uniform="chips")
                chip = btn(chips, text, lambda v=value: self.filter_outfits(v), padx=2, pady=4,
                           bg=ACCENT if value == self.outfit_category else "#33406a")
                chip.config(font=(FONT, 9, "bold"))
                chip.grid(row=index // 3, column=index % 3, sticky="ew", padx=2, pady=2)
            self.picture_grid(area, self.outfit_entries(self.outfit_category), "outfits")
        else:
            self.soon(area, "Effets en direct", ("Glace", "Neige", "Tempête de sable", "Pluie", "Cinéma", "Animation 3D"))

    def soon(self, parent, title, names):
        """Fonction annoncée : visible, mais désactivée tant qu'elle n'existe pas."""
        lbl(parent, f"{title} · Bientôt disponible", fg=GOLD, bold=True, wraplength=285, justify="left").pack(anchor="w", padx=10, pady=(12, 4))
        grid = tk.Frame(parent, bg=PANEL)
        grid.pack(fill="x", padx=8)
        for i, name in enumerate(names):
            grid.columnconfigure(i % 2, weight=1, uniform="soon")
            tile = btn(grid, name + "\nBientôt", lambda: None, bg=BG, padx=4, pady=14)
            tile.config(state="disabled", cursor="arrow", font=(FONT, 9))
            tile.grid(row=i // 2, column=i % 2, sticky="ew", padx=3, pady=3)

    def picture_grid(self, parent, entries, kind):
        """Grandes vignettes sur deux colonnes, chargées hors de la fenêtre."""
        generation = self.scene_generation
        grid = tk.Frame(parent, bg=PANEL)
        grid.pack(fill="x", padx=6, pady=4)
        buttons = []
        for i, entry in enumerate(entries):
            grid.columnconfigure(i % 2, weight=1, uniform="pictures")
            b = btn(grid, "…", lambda e=entry, k=kind: self.choose_library(e, k), bg=BG, width=14, height=7, padx=2, pady=2)
            b.config(font=(FONT, 9), highlightthickness=3, highlightbackground=ACCENT if self.chosen(entry, kind) else BG)
            b.grid(row=i // 2, column=i % 2, padx=4, pady=5)
            if entry.get("mine"):
                self.remove_cross(b, entry, kind)
            buttons.append((entry, b))

        def job():
            for entry, button in buttons:
                if self.scene_generation != generation:
                    return
                try:
                    with Image.open(weechat_library.image_path(entry)) as source:
                        thumb = weechat_library.tile(source, 128, pad=kind == "outfits")

                    def apply(image=thumb, b=button, name=entry.get("name", "")):
                        if self.scene_generation == generation and b.winfo_exists():
                            photo = ImageTk.PhotoImage(image, master=self.root)
                            self.scene_photos.append(photo)
                            b.config(image=photo, text=name, compound="top" if name else "none", width=132, height=150 if name else 132, padx=0, pady=0)
                    self.root.after(0, apply)
                except Exception:
                    def fail(b=button):
                        if self.scene_generation == generation and b.winfo_exists():
                            b.config(text="Indisp.")
                    self.root.after(0, fail)
        threading.Thread(target=job, daemon=True).start()

    # ----- avatars et tenues du catalogue et de l'utilisateur -----
    def outfit_entries(self, category):
        mine = weechat_library.imports("outfits") if category == "all" else []
        return mine + weechat_library.filtered(self.catalogue.get("outfits", []), category, "outfits")

    def filter_outfits(self, category):
        self.outfit_category = category
        self.show_tab("outfits")

    def chosen(self, entry, kind):
        if kind == "outfits":
            return entry.get("id") == self.outfit_id
        return kind == "avatars" and entry.get("id") == self.selected

    def remove_cross(self, button, entry, kind):
        cross = tk.Button(button, text="✕", command=lambda: self.remove_import(entry, kind), bg="#7a1f2b", fg="#ffffff",
                          relief="flat", bd=0, cursor="hand2", font=(FONT, 9, "bold"), padx=5, pady=0)
        cross.place(relx=1.0, rely=0.0, anchor="ne")

    def remove_import(self, entry, kind):
        if self.busy():
            messagebox.showinfo("Weechat", "Arrêtez la session avant de retirer une image.")
            return
        if not messagebox.askyesno("Weechat", "Retirer cette image de votre liste ?"):
            return
        if entry["path"] == self.outfit:
            self.drop_outfit()
        if entry["path"] == self.face:
            self.face = self.avatar = self.avatar_mask = None
            self.face_lbl.config(text="Aucune photo choisie", fg=MUTED)
            self.refresh()
        try:
            os.remove(entry["path"])
        except OSError:
            pass
        self.reload_pictures()

    def reload_pictures(self):
        if self.page == "stream":
            self.show_tab(self.stream_tab_name)
            self.update_summary()
        elif self.page in ("visual", "voice"):
            self.load_library()

    def select_outfit(self, path, name, ident):
        if self.busy():
            messagebox.showinfo("Weechat", "La tenue est fixée pour tout l'appel. Arrêtez l'appel pour la changer.")
            return
        if self.scene.get() == "library":
            messagebox.showinfo("Weechat", "Revenez au décor de l’avatar ou à votre décor réel avant de choisir une tenue. Décor importé et tenue ne peuvent pas être utilisés ensemble.")
            return
        self.outfit, self.outfit_id = path, ident
        self.outfit_lbl.config(text="✓ Tenue prête : " + name, fg=SUCCESS)
        self.outfit_preview.config(text=name + " · Habillage après Démarrer")
        self.outfit_preview.pack(side="bottom", fill="x")
        self.outfit_drop.pack(side="left", padx=(6, 0))
        self.status.config(text="Tenue choisie : " + name + ". Elle apparaît sur l’avatar après le démarrage.")
        self.reload_pictures()

    def choose_scene(self, value):
        if self.busy():
            messagebox.showinfo("Weechat", "La scène est fixée pendant le direct. Arrêtez l’avatar pour la changer.")
            return
        if value == "avatar":
            self.clear_background()
        else:
            self.scene.set("room")
            self.show_scene()
        self.update_summary()

    def update_summary(self):
        if not hasattr(self, "scene_summary"):
            return
        décor = self.background_name if self.scene.get() == "library" else dict(SCENES)[self.scene.get()]
        self.scene_summary.config(text="Scène préparée : " + ("avatar choisi ✓" if self.face else "aucun avatar") +
                                       f" · {décor}" + (" · tenue choisie" if self.outfit else ""))

    # ----- source -----
    def set_source(self, kind):
        if self.busy() or self.relaying():
            messagebox.showinfo("Weechat", "Arrêtez le live avant de changer de source.")
            return
        self.source = kind
        if kind == "camera":
            if getattr(self, "cam_ok", None) != self.cam.get() or self.mirror_thread is None or not self.mirror_thread.is_alive():
                self.check_camera()
            self.status.config(text="Votre caméra, telle qu’elle est. Choisissez un avatar puis « Appliquer la scène », ou lancez le live sans avatar.")
        else:
            self.stop_mirror()
            self.status.config(text={"screen": "L’écran de votre PC sera diffusé avec votre micro. Configurez vos plateformes puis lancez le live.",
                                     "video": "Votre vidéo passera en continu comme un direct et recommencera seule à la fin."}.get(
                kind, "Choisissez une source : votre caméra, une vidéo enregistrée ou l’écran du PC."))
        self.render_pass()
        self.update_stream_buttons()

    def choose_webcam(self):
        names = list(self.stream_source.cget("values"))
        if self.stream_source.get() in names:
            self.cam.set(str(names.index(self.stream_source.get())))
            self.reset_check()

    def set_devices(self, videos, audios):
        self.stream_source.config(values=videos)
        if self.stream_source.get() not in videos:
            self.stream_source.set(videos[0] if videos else "")
        mics = audios + [weechat_stream.NO_MIC]
        self.stream_mic.config(values=mics)
        if self.stream_mic.get() not in mics or (audios and self.stream_mic.get() == weechat_stream.NO_MIC):
            self.stream_mic.set(mics[0])

    def load_devices(self):
        def job():
            try:
                videos, audios = weechat_stream.devices()
            except Exception as exc:
                self.log(f"Caméras et micros introuvables : {exc}")
                return
            self.root.after(0, lambda: self.set_devices(videos, audios))
        threading.Thread(target=job, daemon=True).start()

    def pick_stream_video(self):
        if self.busy() or self.relaying():
            return
        path = filedialog.askopenfilename(filetypes=[("Vidéos", "*.mp4 *.mov *.mkv *.webm *.avi")])
        if path:
            self.stream_video = path
            self.set_source("video")
            self.update_stream_still()

    def update_stream_still(self):
        if (self.busy() or self.relaying()) and hasattr(self, "stream_settings"):
            for control, selected in zip((self.stream_format, self.stream_fit, self.stream_quality), self.stream_settings):
                control.current(selected)
            return
        self.stream_still = None
        if self.stream_video:
            cap = cv2.VideoCapture(self.stream_video)
            try:
                ok, image = cap.read()
            finally:
                cap.release()
            if ok:
                self.stream_still = weechat_cloud.present(image, (960, 540), "portrait" if self.stream_format.current() == 1 else "landscape", self.stream_fit.current() == 0)
        self.resize_preview()

    # ----- scène avec avatar -----
    def apply_scene(self):
        """Démarre l'avatar (Swap Live visuel) avec la scène préparée ; il peut ensuite partir en direct."""
        if self.busy():
            if self.source == "avatar":
                self.stop.set()
                self.update_stream_buttons()
            else:
                messagebox.showinfo("Weechat", "Arrêtez le live en cours avant d’appliquer un avatar.")
            return
        if not self.face:
            messagebox.showwarning("Weechat", "Choisissez d’abord un avatar, ou ajoutez votre image de référence.")
            return
        if getattr(self, "cam_ok", None) != self.cam.get():
            messagebox.showwarning("Weechat", "Activez d’abord votre caméra (bouton « Activer la caméra ») : l’avatar suit vos mouvements.")
            return
        self.live_format.current(self.stream_format.current())
        self.change_live_format()
        self.live_fill = self.stream_fit.current() == 0
        self.toggle()
        if self.busy():
            self.source = "avatar"
            self.status.config(text="L’avatar démarre (10 à 20 secondes, aucun point avant l’image). Ensuite, cliquez « Lancer le live ».")
        self.render_pass()
        self.update_stream_buttons()

    # ----- direct -----
    def relaying(self):
        return self.live_thread is not None and self.live_thread.is_alive()

    def update_stream_buttons(self):
        if not hasattr(self, "stream_btn"):
            return
        live = self.streaming > 0
        self.stream_btn.config(text="Arrêter le live" if live else "Lancer le live", bg=LOCKED if live else OK, fg=FG)
        avatar = self.busy() and self.source == "avatar"
        self.apply_btn.config(text="Arrêter l’avatar" if avatar else "Appliquer la scène · 2 points/s", bg=LOCKED if avatar else OK, fg=FG)
        count = sum(1 for d in self.destinations if d.get("on", True))
        self.platforms_btn.config(text=f"Plateformes · {count} ▾" if count else "Plateformes ▾")

    def render_pass(self, state=None):
        """Droit de diffusion de la source choisie, tel que le serveur le donne."""
        if state is not None:
            self.pass_state = state
        state, kind = self.pass_state, "replay" if self.source == "video" else "live"
        if not self.session:
            text, fg = "Diffusion en direct : connectez-vous à votre compte.", MUTED
        elif state is None:
            text, fg = "Diffusion en direct : vérification…", MUTED
        elif state[kind]:
            day = (state.get(kind + "_until") or "")[:10]
            text, fg = "Diffusion illimitée jusqu'au " + "/".join(reversed(day.split("-"))), SUCCESS
        elif not self.license:
            text, fg = "2 mois de diffusion en direct offerts dès l'activation de Weechat Camera.", WARN
        else:
            text, fg = "Votre période de diffusion est terminée. Prenez un Pass Weechat Streaming (7 jours, 30 jours ou 1 an) depuis votre compte.", WARN
        self.pass_lbl.config(text=text, fg=fg)

    def toggle_stream(self):
        if self.relaying():
            self.live_stop.set()   # le direct s'arrête, l'avatar reste
            return
        if self.busy() and self.source != "avatar":
            self.stop.set()
            return
        if self.source is None:
            messagebox.showwarning("Weechat", "Choisissez d’abord une source : caméra, vidéo ou écran du PC.")
            return
        chosen = [d for d in self.destinations if d.get("on", True)]
        try:
            targets = [weechat_stream.endpoint(d["url"], d["key"]) for d in chosen]
        except ValueError as exc:
            messagebox.showwarning("Weechat", str(exc))
            return
        if not targets:
            messagebox.showwarning("Weechat", "Cliquez « Plateformes » puis « Configurer » pour ajouter au moins une destination.")
            self.open_platforms()
            return
        kind = "replay" if self.source == "video" else "live"
        mic = self.stream_mic.get()
        mic = None if mic == weechat_stream.NO_MIC else mic
        if self.source == "avatar":
            if not self.busy() or self.frame is None:
                messagebox.showwarning("Weechat", "Attendez que votre avatar apparaisse à l’écran, puis lancez le live.")
                return
            source = {"kind": "frames", "audio": mic}
        elif self.source == "video":
            if not self.stream_video:
                messagebox.showwarning("Weechat", "Choisissez d'abord la vidéo à diffuser, dont vous avez les droits.")
                return
            source = {"kind": "file", "path": self.stream_video}
        elif self.source == "screen":
            source = {"kind": "screen", "audio": mic}
        else:
            webcam = self.stream_source.get()
            if not webcam:
                messagebox.showwarning("Weechat", "Aucune webcam trouvée. Branchez-la puis cliquez « Changer de source ».")
                self.load_devices()
                return
            source = {"kind": "camera", "video": webcam, "audio": mic}
        if not self.allowed():
            return
        try:
            state = weechat_account.stream_pass(self.live())
        except weechat_account.AuthError as exc:
            messagebox.showwarning("Weechat", f"Vérification de votre diffusion impossible : {exc}")
            return
        self.render_pass(state)
        if not state[kind]:
            if messagebox.askyesno("Weechat", "Votre période de diffusion en direct est terminée.\nVoir les formules (7 jours, 30 jours, 1 an) ?"):
                webbrowser.open(weechat_account.SITE + "/credits#studio")
            return
        avatar = source["kind"] == "frames"
        if avatar:
            call, stop = self.stop, threading.Event()
            self.live_stop = stop

            def follow():   # sans avatar, plus de direct
                while not stop.wait(0.5):
                    if call.is_set():
                        stop.set()
            threading.Thread(target=follow, daemon=True).start()
        else:
            stop = self.new_session()
            self.previewing = False
        self.streaming = len(targets)
        quality, portrait = self.stream_quality.get(), self.stream_format.current() == 1
        fill = self.stream_fit.current() == 0
        self.stream_settings = (self.stream_format.current(), self.stream_fit.current(), self.stream_quality.current())
        secrets = [d["key"] for d in chosen]

        def guard():
            # Le droit est revérifié pendant le direct : il s'arrête à la fin de la période, pas à la fermeture.
            while not stop.wait(600):
                try:
                    if not weechat_account.stream_pass(self.live())[kind]:
                        self.log("Votre période de diffusion est terminée : le direct s'arrête.")
                        stop.set()
                except weechat_account.AuthError:
                    pass

        def picture():
            current = self.frame
            return current[0] if current is not None else None

        def job():
            try:
                if source["kind"] == "file":
                    source["has_audio"] = weechat_stream.has_audio(source["path"])
                self.log(f"Direct lancé vers {len(targets)} destination(s).")
                weechat_stream.broadcast(lambda: weechat_stream.command(source, targets, quality, portrait, fill=fill), stop,
                                         log=self.log, on_frame=None if avatar else self.on_frame, secrets=secrets,
                                         feed=(picture, weechat_stream.frame_size(quality, portrait)) if avatar else None)
            except Exception as exc:
                self.log(f"Erreur : {weechat_stream.scrub(str(exc), secrets)}")
                self.note(weechat_stream.scrub(str(exc), secrets))
            finally:
                stop.set()
                self.streaming = 0

                def done():
                    if source["kind"] == "camera":
                        self.source = None   # la webcam a été rendue : la choisir de nouveau
                    self.update_stream_buttons()
                self.root.after(0, done)
        threading.Thread(target=guard, daemon=True).start()
        thread = threading.Thread(target=job, daemon=True)
        if avatar:
            self.live_thread = thread
        else:
            self.worker = thread
        thread.start()
        self.update_stream_buttons()

    # ----- plateformes -----
    def open_platforms(self, name=None):
        """Fenêtre des destinations : la liste des plateformes, puis le guide pas à pas de chacune."""
        d = self.platform_window
        if d is None or not d.winfo_exists():
            d = self.platform_window = tk.Toplevel(self.root)
            d.title("Weechat — Plateformes de diffusion")
            d.configure(bg=PANEL)
            d.geometry("600x640")
        d.lift()
        for w in d.winfo_children():
            w.destroy()
        if name:
            self.show_platform(d, name)
            return
        lbl(d, "Plateformes de diffusion", size=14, bold=True).pack(anchor="w", padx=18, pady=(14, 0))
        lbl(d, "1. Choisissez une source  →  2. (facultatif) avatar, puis « Appliquer la scène »  →  3. « Configurer » une plateforme  →  4. « Lancer le live ».\n"
               "Configurer une destination ne lance pas de direct. Vos clés restent sur ce PC.",
            fg=MUTED, size=9, wraplength=560, justify="left").pack(anchor="w", padx=18, pady=(2, 8))
        self.dest_list = tk.Frame(d, bg=PANEL)
        self.dest_list.pack(fill="x", padx=18)
        self.render_destinations()
        body = tk.Frame(d, bg=PANEL)
        body.pack(fill="both", expand=True, padx=12, pady=(6, 10))
        rows = self.scroll_settings(body)
        saved = {x["name"] for x in self.destinations}
        for platform in weechat_stream.GUIDES:
            r = tk.Frame(rows, bg=BG)
            r.pack(fill="x", padx=6, pady=2)
            lbl(r, platform, bg=BG, bold=True).pack(side="left", padx=10, pady=7)
            if platform in saved:
                lbl(r, "✓ configurée", bg=BG, fg=SUCCESS, size=9).pack(side="left")
            btn(r, "Configurer", lambda p=platform: self.open_platforms(p), bg="#33406a", pady=3).pack(side="right", padx=8)

    def show_platform(self, d, name):
        guide = weechat_stream.GUIDES[name]
        btn(d, "←  Toutes les plateformes", self.open_platforms, bg=PANEL, anchor="w").pack(anchor="w", padx=12, pady=(10, 0))
        lbl(d, name, size=15, bold=True).pack(anchor="w", padx=18, pady=(6, 0))
        lbl(d, "⚠ " + guide["needs"]["fr"], fg=WARN, size=9, wraplength=560, justify="left").pack(anchor="w", padx=18, pady=(2, 6))
        form = tk.Frame(d, bg=PANEL)
        form.pack(side="bottom", fill="x", padx=18, pady=(4, 14))
        lbl(form, "Adresse de diffusion (rtmp://…)", fg=MUTED, size=9).pack(anchor="w")
        self.dest_url = tk.Entry(form, bg=BG, fg=FG, insertbackground=FG, relief="flat")
        self.dest_url.pack(fill="x", pady=2, ipady=4)
        self.dest_url.insert(0, guide["server"])
        lbl(form, "Clé de diffusion (personnelle : ne la montrez à personne)", fg=MUTED, size=9).pack(anchor="w")
        self.dest_key = tk.Entry(form, bg=BG, fg=FG, insertbackground=FG, relief="flat", show="•")
        self.dest_key.pack(fill="x", pady=2, ipady=4)
        row = tk.Frame(form, bg=PANEL)
        row.pack(fill="x", pady=(6, 0))
        btn(row, f"Enregistrer {name}", lambda: self.add_destination(name), bg=OK).pack(side="left")
        if guide["site"]:
            btn(row, "Ouvrir le site", lambda: webbrowser.open(guide["site"]), bg="#33406a").pack(side="left", padx=8)
        body = tk.Frame(d, bg=PANEL)
        body.pack(fill="both", expand=True, padx=12)
        steps = self.scroll_settings(body)
        for number, step in enumerate(guide["steps"]["fr"], 1):
            r = tk.Frame(steps, bg=BG)
            r.pack(fill="x", padx=6, pady=3)
            tk.Label(r, text=str(number), bg=ACCENT, fg=BG, font=(FONT, 11, "bold"), width=3).pack(side="left", fill="y")
            lbl(r, step, bg=BG, wraplength=470, justify="left").pack(side="left", padx=10, pady=8)

    def add_destination(self, name):
        url, key = self.dest_url.get(), self.dest_key.get()
        try:
            weechat_stream.endpoint(url, key)
        except ValueError as exc:
            messagebox.showwarning("Weechat", str(exc))
            return
        if self.busy() or self.relaying():
            messagebox.showinfo("Weechat", "Arrêtez le live avant de modifier les destinations.")
            return
        self.destinations = [x for x in self.destinations if x["name"] != name]
        self.destinations.append({"name": name, "url": url.strip(), "key": key.strip(), "on": True})
        weechat_stream.save(self.destinations)
        self.open_platforms()
        self.update_stream_buttons()

    def render_destinations(self):
        if self.dest_list is None or not self.dest_list.winfo_exists():
            return
        for w in self.dest_list.winfo_children():
            w.destroy()
        if not self.destinations:
            lbl(self.dest_list, "Aucune destination pour l'instant.", fg=WARN, wraplength=540, justify="left").pack(anchor="w")
        for item in self.destinations:
            r = tk.Frame(self.dest_list, bg=PANEL)
            r.pack(fill="x", pady=1)
            var = tk.BooleanVar(value=bool(item.get("on", True)))

            def flip(i=item, v=var):
                i["on"] = v.get()
                weechat_stream.save(self.destinations)
                self.update_stream_buttons()
            tk.Checkbutton(r, text=f"{item['name']} · clé …{item['key'][-4:]}", variable=var, command=flip, bg=PANEL, fg=FG,
                           selectcolor=BG, activebackground=PANEL, activeforeground=FG, font=(FONT, 10), anchor="w").pack(side="left")
            def drop(i=item):
                if self.busy() or self.relaying():
                    return
                self.destinations.remove(i)
                weechat_stream.save(self.destinations)
                self.open_platforms()
                self.update_stream_buttons()
            b = btn(r, "Retirer", drop, bg="#33406a")
            b.config(padx=6, pady=1, font=(FONT, 8, "bold"))
            b.pack(side="right")

    def toggle_advanced(self):
        if self.advanced.winfo_manager():
            self.advanced.pack_forget()
            self.advanced_btn.config(text="▸  Réglages de l’image (qualité, tenue, cadrage)")
        else:
            self.advanced.pack(fill="x", after=self.advanced_btn)
            self.advanced_btn.config(text="▾  Réglages de l’image (qualité, tenue, cadrage)")

    def scroll_settings(self, parent):
        canvas = tk.Canvas(parent, bg=PANEL, highlightthickness=0, width=280)
        bar = ttk.Scrollbar(parent, orient="vertical", command=canvas.yview)
        bar.pack(side="right", fill="y")
        canvas.pack(fill="both", expand=True)
        canvas.configure(yscrollcommand=bar.set)
        content = tk.Frame(canvas, bg=PANEL)
        window = canvas.create_window(0, 0, window=content, anchor="nw")
        content.bind("<Configure>", lambda e: canvas.configure(scrollregion=canvas.bbox("all")))
        canvas.bind("<Configure>", lambda e: canvas.itemconfigure(window, width=e.width))
        def wheel(e):
            if str(e.widget).startswith(str(content)):
                canvas.yview_scroll(-1 if e.delta > 0 or getattr(e, "num", None) == 4 else 1, "units")
        self.root.bind_all("<MouseWheel>", wheel, add="+")
        self.root.bind_all("<Button-4>", wheel, add="+")
        self.root.bind_all("<Button-5>", wheel, add="+")
        return content

    def layout_widths(self):
        """Keep labels readable at desktop scaling without squeezing the avatar away."""
        compact = self.root.winfo_width() < 1180
        self.navigation_panel.config(width=170 if compact else 210)
        self.settings_panel.config(width=(300 if compact else 400) if self.page == "voice" else 280 if compact else 370 if self.page == "stream" else 350)
        self.library_column.config(height=(176 if self.root.winfo_height() < 760 else 186) if self.library_open else 66)
        self.nav_buttons["transform"].config(text="Motion\nTransfer" if compact else "Motion Transfer")
        self.nav_buttons["stream"].config(text="Weechat\nStreaming\nNouveau" if compact else "Weechat Streaming\nNouveau")

    def select_page(self, page):
        if page != self.page and self.busy():
            messagebox.showinfo("Weechat", "Arrêtez la session en cours avant de changer de fonction.")
            return
        self.close_fullscreen()
        self.page = page
        self.fullscreen_btn.pack_forget()
        self.scene_btn.pack_forget()
        if page in ("visual", "voice"):
            self.fullscreen_btn.pack(side="right", before=self.wide_btn)
            self.scene_btn.pack(side="right")
        self.camera_hint.config(text="Sélectionnez « Weechat Camera » dans votre application d’appel. Votre vraie caméra, à gauche, reste privée : seul l'avatar est envoyé." if page in ("visual", "voice") else "Choisissez « Weechat Camera » et le micro « CABLE Output » dans votre application pour diffuser le fichier." if page == "studio" else "Le direct part de ce PC vers vos pages : gardez Weechat ouvert et la connexion stable. Vos clés restent sur ce PC." if page == "stream" else "Le résultat sera enregistré sur le Bureau. Vous pourrez ensuite le choisir dans Diffusion en boucle.")
        self.update_camera_hint()
        for frame in (self.live_tab, self.voice_workspace, self.studio_tab, self.transform_tab, self.stream_tab):
            frame.pack_forget()
        frame = self.voice_workspace if page == "voice" else self.live_tab if page == "visual" else self.studio_tab if page == "studio" else self.stream_tab if page == "stream" else self.transform_tab
        self.btn.pack_forget()
        if page in ("visual", "voice"):
            self.btn.pack(side="bottom", fill="x", padx=10, pady=4)
        frame.pack(fill="both", expand=True)
        # Weechat Streaming a sa propre colonne plus large : deux grandes vignettes côte à côte.
        self.layout_widths()
        self.size_camera(self.settings_panel.winfo_width())
        self.preview_stop.set()
        if page != "voice":
            self.clear_conversation()
            self.dialog_names = {"me": "Moi", "other": "Interlocuteur"}
        titles = {"visual": ("Swap Live Visuel", "2 points / seconde · sans voix traduite"),
                  "voice": ("Voix & Traduction", "5 points / seconde"),
                  "studio": ("Diffusion en boucle", "Pour vos appels WhatsApp, Telegram… · sans points"),
                  "transform": ("Motion Transfer", f"{TRANSFORM_POINTS_PER_SECOND} points / seconde · 15 s maximum"),
                  "stream": ("Weechat Streaming", "Vos lives sur TikTok, YouTube, Facebook… · sans points (avec avatar : 2 points/s)")}
        title, rate = titles[page]
        self.page_title.config(text=title)
        self.page_rate.config(text=rate)
        self.mode.set("voice" if page == "voice" else "visual")
        self.show_voice()
        self.cam_box.pack_forget()
        if page in ("visual", "voice"):
            self.cam_box.pack(fill="x", padx=12, pady=(0, 8), before=self.settings_host)
        else:
            self.stop_mirror()
        for key, button in self.nav_buttons.items():
            button.config(bg=PAGE_COLORS[key] if key == page else PANEL, fg="#ffffff" if key == page else FG)
        self.btn.config(text="Démarrer avec la voix" if page == "voice" else "Démarrer le Swap Live")
        self.update_video_preview()
        self.update_license()
        self.live_top.pack_forget()
        self.live_bar.pack_forget()
        self.chooser.place_forget()
        if page == "stream":
            if self.source == "camera":
                self.source = None   # la webcam a été libérée en changeant d'écran
            self.live_top.pack(fill="x", padx=12, pady=(0, 4), before=self.stage)
            self.live_bar.pack(fill="x", padx=9, pady=(0, 2), before=self.status)
            self.show_tab(self.stream_tab_name)
            self.update_summary()
            self.update_stream_buttons()
            if not self.stream_source.cget("values"):
                self.load_devices()
        else:
            self.scene_generation += 1
        self.render_pass()
        if page == "voice":
            self.status.config(text="Choisissez vos langues et une voix proposée ou importée. Les lèvres suivent vos mouvements, pas le son traduit.")
        elif page == "visual":
            self.status.config(text="Sans voix traduite : restez silencieux ou utilisez votre micro naturel dans l'application d'appel.")
        elif page == "studio":
            self.status.config(text="Une vidéo passe en boucle dans Weechat Camera pendant vos appels. L'aperçu est gratuit ; la diffusion utilise le temps de votre Pass Weechat Streaming.")
        elif page == "stream":
            self.status.config(text="Choisissez une source : votre caméra, une vidéo enregistrée ou l’écran du PC.")
        else:
            self.status.config(text="Choisissez une photo et une vidéo de 15 s maximum. Vérifiez l'estimation avant de lancer la transformation.")
        self.library_column.pack_forget()
        if page in ("visual", "voice"):
            self.library_column.pack(side="bottom", fill="x", padx=12, pady=(6, 8), before=self.stage)
            if self.library_kind == "avatars":
                self.load_library()

    def build_library(self, parent):
        """Horizontal catalogue below the preview, with private local selection unchanged."""
        self.gallery_bar = tk.Frame(parent, bg=PANEL)
        self.gallery_bar.pack(fill="x")
        self.kind_buttons = {}
        for index, (kind, text) in enumerate((("avatars", "Avatars"), ("mine", "Mes avatars"), ("outfits", "Tenues"), ("backgrounds", "Décors"))):
            self.gallery_bar.columnconfigure(index, weight=1, uniform="kinds")
            b = btn(self.gallery_bar, text, lambda k=kind: self.toggle_library(k), padx=2, pady=4)
            b.config(font=(FONT, 9, "bold"))
            b.grid(row=0, column=index, sticky="ew", padx=1, pady=1)
            self.kind_buttons[kind] = b
        filters = tk.Frame(parent, bg=PANEL)
        filters.pack(fill="x", pady=2)
        self.library_cat = ttk.Combobox(filters, state="readonly", width=12)
        self.library_cat.pack(side="left", fill="x", expand=True)
        self.library_cat.bind("<<ComboboxSelected>>", lambda e: self.load_library())
        btn(filters, "+ Importer", self.import_library, bg=PANEL, padx=5, pady=2).pack(side="right", padx=(4, 0))
        self.library_credit = lbl(parent, "Bibliothèque gratuite", fg=MUTED, size=8, wraplength=500, justify="left")
        self.library_credit.pack(side="bottom", fill="x")
        self.outfit_preview = lbl(parent, "", fg=SUCCESS, size=8, wraplength=500, justify="left")
        # A selected garment is described above the images; its large image never squeezes the avatar.
        carousel = tk.Frame(parent, bg=BG)
        self.gallery_carousel = carousel
        carousel.pack(fill="both", expand=True)
        self.gallery_up = btn(carousel, "◀", lambda: self.gallery_canvas.xview_scroll(-1, "pages"), bg=PANEL, padx=4)
        self.gallery_up.pack(side="left", fill="y")
        self.gallery_down = btn(carousel, "▶", lambda: self.gallery_canvas.xview_scroll(1, "pages"), bg=PANEL, padx=4)
        self.gallery_down.pack(side="right", fill="y")
        self.gallery_canvas = tk.Canvas(carousel, bg=BG, highlightthickness=0, height=120, width=1)
        self.gallery_canvas.pack(fill="both", expand=True, padx=3)
        self.gallery_inner = tk.Frame(self.gallery_canvas, bg=BG)
        self.gallery_canvas.create_window(0, 0, window=self.gallery_inner, anchor="nw")
        self.gallery_inner.bind("<Configure>", lambda e: self.gallery_canvas.configure(scrollregion=self.gallery_canvas.bbox("all")))
        self.bind_library_scroll(self.gallery_canvas)
        self.switch_library("avatars", load=False)
        self.gallery_carousel.pack_forget()
        self.library_credit.pack_forget()

    def toggle_library(self, kind):
        self.library_open = not self.library_open or kind != self.library_kind
        if self.library_open:
            self.gallery_carousel.pack(fill="both", expand=True)
            self.library_credit.pack(side="bottom", fill="x")
            self.switch_library(kind)
        else:
            self.gallery_carousel.pack_forget()
            self.library_credit.pack_forget()
        self.layout_widths()

    def bind_library_scroll(self, widget):
        canvas = self.gallery_canvas
        widget.bind("<Left>", lambda e: canvas.xview_scroll(-2, "units"))
        widget.bind("<Right>", lambda e: canvas.xview_scroll(2, "units"))
        widget.bind("<MouseWheel>", lambda e: canvas.xview_scroll(-1 if e.delta > 0 else 1, "units"))
        widget.bind("<Button-4>", lambda e: canvas.xview_scroll(-1, "units"))
        widget.bind("<Button-5>", lambda e: canvas.xview_scroll(1, "units"))

    def switch_library(self, kind, load=True):
        self.library_kind = kind
        names = {"avatars": weechat_library.AV_NAMES, "mine": {"all": "Mes avatars"}, "outfits": weechat_library.OUTFIT_NAMES,
                 "backgrounds": {"all": "Tous", **weechat_library.BG_NAMES}}[kind]
        for name, button in self.kind_buttons.items():
            button.config(bg=ACCENT if name == kind else "#33406a", fg=BG if name == kind else FG)
        self.library_categories = names
        self.library_cat.config(values=list(names.values()))
        self.library_cat.set(next(iter(names.values())))
        if load:
            self.load_library()

    def load_library(self):
        self.library_generation += 1
        generation, kind = self.library_generation, self.library_kind
        for widget in self.gallery_inner.winfo_children():
            widget.destroy()
        self.library_photos = []
        self.library_buttons = {}
        category = next((key for key, text in self.library_categories.items() if text == self.library_cat.get()), "all")
        if kind == "mine":
            entries, kind = weechat_library.imports("avatars"), "avatars"
        elif kind == "outfits":
            entries = self.outfit_entries(category)
        else:
            entries = weechat_library.filtered(self.catalogue[kind], category, kind)
        self.gallery_canvas.xview_moveto(0)
        if kind == "outfits":
            keep = btn(self.gallery_inner, "Tenue\nd’origine", self.drop_outfit, bg=PANEL, width=13, height=3)
            keep.pack(side="left", padx=4, pady=4)
            self.bind_library_scroll(keep)
        if kind == "backgrounds":
            keep = btn(self.gallery_inner, "Décor de\nl’avatar", self.clear_background, bg=PANEL, width=11, height=4)
            keep.pack(side="left", padx=4, pady=4)
            self.bind_library_scroll(keep)
        buttons = []
        for entry in entries:
            b = btn(self.gallery_inner, "Chargement…", lambda e=entry, k=kind: self.choose_library(e, k), bg=PANEL, width=13, height=6, padx=4, pady=4)
            b.pack(side="left", padx=4, pady=3)
            self.bind_library_scroll(b)
            b.configure(highlightthickness=3, highlightcolor="#19B5FE", highlightbackground=GOLD if self.chosen(entry, kind) else BG, bg=BG, activebackground=BG, bd=0)
            if kind == "avatars":
                self.library_buttons[entry.get("id")] = b
            if entry.get("mine"):
                self.remove_cross(b, entry, kind)
            b.bind("<FocusIn>", lambda event, button=b: self.reveal_library_button(button))
            b.bind("<Return>", lambda event, button=b: button.invoke())
            buttons.append((entry, b))
        def job():
            for entry, button in buttons:
                if self.library_generation != generation:
                    return
                try:
                    path = weechat_library.image_path(entry)
                    with Image.open(path) as source:
                        thumb = weechat_library.tile(source, 80, pad=kind == "outfits")
                    def apply(image=thumb, b=button, name=entry.get("name", "") if kind == "outfits" else ""):
                        if self.library_generation == generation and b.winfo_exists():
                            photo = ImageTk.PhotoImage(image, master=self.root)
                            self.library_photos.append(photo)
                            b.config(image=photo, text=name, compound="top" if name else "none", font=(FONT, 9), width=86, height=104 if name else 86, padx=0, pady=0)
                    self.root.after(0, apply)
                except Exception:
                    def fail(b=button):
                        if self.library_generation == generation and b.winfo_exists():
                            b.config(text="Indisponible")
                    self.root.after(0, fail)
        threading.Thread(target=job, daemon=True).start()

    def reveal_library_button(self, button):
        self.root.update_idletasks()
        total = max(1, self.gallery_inner.winfo_reqwidth())
        start, end = self.gallery_canvas.xview()
        top, bottom = button.winfo_x() / total, (button.winfo_x() + button.winfo_width()) / total
        if top < start:
            self.gallery_canvas.xview_moveto(top)
        elif bottom > end:
            self.gallery_canvas.xview_moveto(max(0, bottom - (end - start)))

    def choose_library(self, entry, kind):
        if self.busy():
            messagebox.showinfo("Weechat", "Arrêtez la session avant de changer votre image.")
            return
        def job():
            try:
                path = weechat_library.image_path(entry)
                image = weechat_cloud.read_image(path)
                if image is None:
                    raise ValueError("Image illisible")
                mask = weechat_decor.load_mask(entry.get("id"), image) if kind == "avatars" else None
                def apply():
                    if self.busy():
                        return
                    if kind == "avatars":
                        self.set_avatar(path, image, mask)
                        self.mark_selected(entry.get("id"))
                    elif kind == "outfits":
                        self.select_outfit(path, entry.get("name", "Tenue"), entry.get("id"))
                    else:
                        self.set_background(image, entry.get("title") or entry.get("id") or "Décor choisi")
                    self.library_credit.config(text=entry.get("credit", ""))
                    if self.library_open:
                        self.toggle_library(self.library_kind)
                self.root.after(0, apply)
            except Exception:
                self.root.after(0, lambda: messagebox.showwarning("Weechat", "Image indisponible. Importez une image de votre appareil ou réessayez."))
        threading.Thread(target=job, daemon=True).start()

    def mark_selected(self, key):
        """Entoure l'avatar actif dans le carrousel."""
        self.selected = key
        for ident, button in self.library_buttons.items():
            if button.winfo_exists():
                button.configure(highlightbackground=GOLD if ident == key else BG)

    def clear_background(self):
        if self.busy():
            messagebox.showinfo("Weechat", "Arrêtez la session avant de changer le décor.")
            return
        self.background = None
        self.background_name = None
        self.scene.set("avatar")
        self.decor_thumb.config(image="")
        self.decor_thumb.image = None
        self.show_scene()
        self.status.config(text="Le prochain appel utilise le décor de la photo d’avatar.")

    def set_background(self, image, name):
        if self.busy():
            return
        if self.page in ("visual", "voice", "stream") and self.outfit:
            messagebox.showinfo("Weechat", "Retirez la tenue importée avant de choisir un décor de bibliothèque. Un appel accepte l’avatar et une seule autre image.")
            return
        self.background = image
        self.background_name = name
        if self.page in ("visual", "voice", "stream"):
            self.scene.set("library")
            thumb = weechat_cloud.fill_canvas(image, (192, 108))
            photo = ImageTk.PhotoImage(Image.fromarray(cv2.cvtColor(thumb, cv2.COLOR_BGR2RGB)), master=self.root)
            self.decor_thumb.config(image=photo)
            self.decor_thumb.image = photo
            self.show_scene()
            self.status.config(text="Décor choisi pour le prochain appel : " + name + (". Aperçu fixe gratuit ; le rendu animé peut différer." if self.avatar_mask is not None else ". Aperçu immédiat indisponible pour cet avatar ; le résultat apparaît après Démarrer."))
            self.refresh()
            self.update_summary()
        else:
            self.status.config(text="Arrière-plan choisi pour les bordures de la vidéo ; la vidéo elle-même reste intacte.")

    def toggle_wide(self):
        if self.navigation_panel.winfo_manager():
            self.navigation_panel.pack_forget()
            self.wide_btn.config(text="Afficher le menu")
        else:
            self.navigation_panel.pack(side="left", fill="y", padx=(0, 10), before=self.settings_panel)
            self.wide_btn.config(text="Vue large")

    def change_quality(self):
        if self.busy():
            self.quality.current(1 if self.live_resolution == "1080p" else 0)
            messagebox.showinfo("Weechat", "La qualité est fixée pour tout l’appel. Arrêtez l’appel pour la changer.")
            return
        self.live_resolution = "1080p" if self.quality.current() == 1 else "720p"

    def import_library(self):
        if self.library_kind in ("avatars", "mine"):
            self.pick()
            return
        if self.library_kind == "outfits":
            self.pick_outfit()
            return
        if self.busy():
            messagebox.showinfo("Weechat", "Arrêtez la session avant de changer le fond.")
            return
        path = filedialog.askopenfilename(filetypes=[("Images", "*.jpg *.jpeg *.png *.webp")])
        if path:
            image = weechat_cloud.read_image(path)
            if image is None:
                messagebox.showwarning("Weechat", "Image illisible : choisissez JPG, PNG ou WebP.")
                return
            self.set_background(image, os.path.basename(path))

    def show_scene(self):
        text = "Décor choisi" if self.scene.get() == "library" else dict(SCENES)[self.scene.get()]
        self.scene_btn.config(text="▣  " + ("Décor : " + (self.background_name or "Choisi")[:24] if self.scene.get() == "library" else text))
        if hasattr(self, "scene_lbl"):
            self.scene_lbl.config(text="Décor derrière l’avatar : " + (self.background_name or text) if self.scene.get() == "library" else "Décor derrière l’avatar : " + text)
        self.update_scene_preview()
        self.refresh()

    def update_scene_preview(self):
        """Label the free composition; retain a reference fallback for unprepared images."""
        if not hasattr(self, "scene_preview"):
            return
        if self.page not in ("visual", "voice") or self.busy() or self.scene.get() == "avatar":
            self.scene_preview.pack_forget()
            return
        reference = self.mirror if self.scene.get() == "room" else self.background
        if self.avatar_mask is not None and reference is not None:
            self.scene_preview.config(image="", text="Aperçu fixe gratuit\nLe rendu animé peut différer")
            self.scene_preview.image = None
            self.scene_preview.pack(fill="x", padx=12, pady=(0, 4), before=self.status)
            return
        caption = "Votre pièce · aperçu privé" if self.scene.get() == "room" else "Décor choisi · référence"
        if reference is None:
            self.scene_preview.config(image="", text="Activez votre caméra\npour voir votre pièce")
            self.scene_preview.image = None
        else:
            thumb = weechat_cloud.fill_canvas(reference, (80, 45))
            photo = ImageTk.PhotoImage(Image.fromarray(cv2.cvtColor(thumb, cv2.COLOR_BGR2RGB)), master=self.root)
            self.scene_preview.config(image=photo, text=caption + "\nRésultat avatar après Démarrer")
            self.scene_preview.image = photo
        self.scene_preview.pack(fill="x", padx=12, pady=(0, 4), before=self.status)

    def resize_preview(self):
        if not hasattr(self, "preview_holder"):
            return
        if self.page in ("visual", "voice"):
            orientation = self.live_orientation
        elif self.page == "studio":
            orientation = "portrait" if self.video_format.current() == 1 else "landscape"
        elif self.page == "stream" and self.source != "avatar":
            orientation = "portrait" if self.stream_format.current() == 1 else "landscape"
        elif self.page == "stream":
            orientation = self.live_orientation
        else:
            orientation = "landscape"
        width, height = self.preview_holder.winfo_width(), self.preview_holder.winfo_height()
        if orientation == "portrait":
            h = max(2, min(height, int(width * 16 / 9)))
            size = (max(2, int(h * 9 / 16)), h)
        else:
            size = screen_size(width, height)
        self.preview_screen.place(relx=0.5, rely=0.5, anchor="center", width=size[0], height=size[1])

    def change_live_format(self):
        if self.busy():
            self.live_format.current(1 if self.live_orientation == "portrait" else 0)
            return
        self.live_orientation = "portrait" if self.live_format.current() == 1 else "landscape"
        self.update_camera_hint()
        self.resize_preview()
        self.refresh()

    def update_camera_hint(self):
        if self.page not in ("visual", "voice", "studio"):
            return
        portrait = self.live_orientation == "portrait" if self.page != "studio" else self.video_format.current() == 1
        name = "Weechat Camera Portrait" if portrait else "Weechat Camera"
        self.camera_hint.config(text=f"Dans votre application d’appel, choisissez « {name} »"
                                + (" et le micro « CABLE Output »." if self.page == "studio" else ". Votre vraie caméra reste privée : seul l’avatar est envoyé.")
                                + (" Format vertical ; le plein écran sur le téléphone reste à vérifier dans votre application d’appel." if portrait else ""))

    def apply_use(self, kind):
        control = getattr(self, kind + "_use")
        if self.busy():
            control.current(getattr(self, kind + "_use_index", 0))
            messagebox.showinfo("Weechat", "Arrêtez la session avant de changer d’utilisation.")
            return
        index = control.current()
        setattr(self, kind + "_use_index", index)
        portrait = index in (1, 2)
        getattr(self, kind + "_format").current(1 if portrait else 0)
        getattr(self, kind + "_fit").current(1)
        if kind == "live":
            self.live_fill = True
            self.change_live_format()
        else:
            self.update_video_preview()
        self.status.config(text="Format adapté à l’utilisation choisie. Plein cadre : recadrage sans étirement. Vérifiez l’image reçue dans votre application.")

    def change_live_framing(self):
        if self.busy():
            self.live_fit.current(1 if self.live_fill else 0)
            return
        self.live_fill = self.live_fit.current() == 1
        self.refresh()

    def toggle_scene(self):
        if self.busy():
            messagebox.showinfo("Weechat", "Le décor est fixé pour tout l'appel. Arrêtez l'appel pour le changer.")
            return
        choices = ["avatar", "room"] + (["library"] if self.background is not None else [])
        self.scene.set(choices[(choices.index(self.scene.get()) + 1) % len(choices)])
        self.show_scene()

    def pick_outfit(self):
        if self.scene.get() == "library":
            messagebox.showinfo("Weechat", "Revenez au décor de l’avatar ou à votre décor réel avant d’importer une tenue. Décor importé et tenue importée ne peuvent pas être utilisés ensemble.")
            return
        if self.busy():
            messagebox.showinfo("Weechat", "La tenue est fixée pour tout l'appel. Arrêtez l'appel pour la changer.")
            return
        path = filedialog.askopenfilename(filetypes=[("Images", "*.jpg *.jpeg *.png *.webp")])
        if not path:
            return
        if weechat_cloud.read_image(path) is None:
            messagebox.showwarning("Weechat", "Image illisible : choisissez JPG, PNG ou WebP.")
            return
        saved = weechat_library.save_import("outfits", path)
        self.outfit_category = "all"
        self.select_outfit(saved, os.path.basename(path), "mine-" + os.path.splitext(os.path.basename(saved))[0])

    def drop_outfit(self):
        if self.busy():
            messagebox.showinfo("Weechat", "La tenue est fixée pour tout l'appel. Arrêtez l'appel pour la changer.")
            return
        self.outfit = self.outfit_id = None
        self.outfit_lbl.config(text="Tenue de la photo d'avatar.", fg=MUTED)
        self.outfit_preview.config(image="", text="")
        self.outfit_preview.image = None
        self.outfit_preview.pack_forget()
        self.outfit_drop.pack_forget()
        self.reload_pictures()

    def set_avatar(self, path, image, mask=None):
        self.face, self.avatar = path, image
        self.avatar_mask = mask
        self.face_lbl.config(text="✓ Avatar prêt : " + os.path.basename(path) + ("\nDécor immédiat disponible" if mask is not None else "\nAperçu de décor non préparé"), fg=SUCCESS)
        if self.scene.get() != "avatar":
            self.status.config(text="Aperçu fixe gratuit ; le rendu animé peut différer." if mask is not None else "Aperçu immédiat indisponible pour cet avatar. Le décor reste choisi pour le prochain appel.")
        self.update_summary()
        self.refresh()
        self.log("Avatar prêt. Démarrez pour voir ses mouvements : le direct consomme vos points même sans appel WhatsApp.")

    def pick_transform_photo(self):
        if self.busy():
            return
        path = filedialog.askopenfilename(filetypes=[("Images", "*.jpg *.jpeg *.png *.webp")])
        if path and weechat_cloud.read_image(path) is not None:
            self.transform_face = path
            self.transform_photo_lbl.config(text="✓ " + os.path.basename(path), fg=SUCCESS)
            with Image.open(path) as source:
                photo = ImageTk.PhotoImage(weechat_library.tile(source, 120), master=self.root)
            self.transform_photo_card.config(image=photo, compound="top", text="Changer la photo")
            self.transform_photo_card.image = photo

    def pick_transform_video(self):
        if self.busy():
            return
        path = filedialog.askopenfilename(filetypes=[("Vidéo", "*.mp4")])
        if not path:
            return
        import math
        cap = cv2.VideoCapture(path)
        try:
            fps, count = cap.get(cv2.CAP_PROP_FPS), cap.get(cv2.CAP_PROP_FRAME_COUNT)
            duration = count / fps if fps > 0 else 0
        finally:
            cap.release()
        self.transform_video = path
        self.transform_video_lbl.config(text=os.path.basename(path), fg=FG)
        if duration <= 0 or duration > 15 or os.path.getsize(path) > 25 * 1024 * 1024:
            self.transform_cost.config(text="Vidéo refusée : 15 secondes et 25 Mo maximum.")
        else:
            self.transform_cost.config(text=f"Estimation : {math.ceil(duration) * TRANSFORM_POINTS_PER_SECOND} points · {duration:.1f} s. Durée vérifiée par le serveur.")

    def update_video_preview(self):
        if self.busy() and hasattr(self, "video_settings"):
            for control, selected in zip((self.video_format, self.video_fit, self.video_size), self.video_settings):
                control.current(selected)
            return
        self.update_camera_hint()
        self.preview_video = None
        if self.page == "studio" and self.video:
            cap = cv2.VideoCapture(self.video)
            try:
                ok, image = cap.read()
            finally:
                cap.release()
            if ok:
                self.preview_video = weechat_cloud.present(image, (960, 540), "portrait" if self.video_format.current() == 1 else "landscape", self.video_fit.current() == 1)
        self.resize_preview()


    # ---------- Compte Weechat ----------
    def live(self):
        """Session au jeton valide (renouvelé en silence s'il est périmé)."""
        self.session = weechat_account.fresh(self.session)
        return self.session

    def _restore(self):
        s = weechat_account.restore()
        if s:
            self.session = s
            self.load_balances()

    def update_license(self):
        """Bouton à côté de l'écran : licence active, ou accès direct à son achat."""
        if self.page == "transform":       # la transformation enregistre un fichier, sans caméra
            self.license_btn.pack_forget()
            return
        if not self.license_btn.winfo_manager():
            self.license_btn.pack(anchor="w", pady=(0, 4), before=self.preview_tools)
        if self.session and self.license:
            self.license_btn.config(text="✔ Caméra activée à vie", bg=OK, fg=FG)
        else:
            self.license_btn.config(text="Activer la caméra · 10 000 FCFA", bg=LOCKED, fg=FG)
        if not self.busy():
            state = "normal" if self.session and self.license else "disabled"
            self.btn.config(state=state)
            self.studio_btn.config(state=state)
            self.stream_btn.config(state=state)
            self.apply_btn.config(state=state)

    def activate_camera(self):
        if not self.session:
            messagebox.showwarning("Weechat", "Connectez-vous à votre compte Weechat pour activer la caméra.")
            self.login_dialog()
        elif self.license:
            messagebox.showinfo("Weechat", "Weechat Camera est activée à vie sur votre compte.\n\nElle s'allume quand vous démarrez "
                                           "le Swap Live ou la diffusion : choisissez « Weechat Camera » dans votre application d'appel.")
        else:
            webbrowser.open(weechat_account.SITE + "/credits#camera")

    def render_account(self, points=None, seconds=None):
        self.update_license()
        for w in self.account.winfo_children():
            w.destroy()
        if not self.session:
            tk.Label(self.account, text="Mode invité — non connecté  ", bg=BG, fg=WARN,
                     font=(FONT, 10)).pack(side="left")
            btn(self.account, "Se connecter", self.login_dialog).pack(side="left", padx=4)
            btn(self.account, "Créer un compte", lambda: webbrowser.open(weechat_account.SITE + "/inscription"),
                bg=PANEL).pack(side="left")
            return
        bal = "Chargement des soldes…" if points is None else \
            f"{points} pts  ·  {seconds // 60} min audio  ·  Caméra {'active à vie' if self.license else 'à activer'}"
        info = tk.Frame(self.account, bg=BG)
        info.pack(fill="x")
        profile = self.account_profile or {}
        identity = tk.Frame(info, bg=BG)
        identity.pack(fill="x")
        name = profile.get("name") or self.session.get("user", {}).get("email", "")
        badge = tk.Label(identity, text=weechat_account.profile_symbol(name, profile.get("choice")),
                         bg=PANEL, fg=ACCENT, font=(FONT, 13, "bold"), width=3)
        self.account_photo = None
        if profile.get("photo"):
            try:
                import io
                from PIL import ImageOps
                image = ImageOps.fit(Image.open(io.BytesIO(profile["photo"])).convert("RGB"), (30, 30))
                self.account_photo = ImageTk.PhotoImage(image)
                badge.config(image=self.account_photo, text="", width=30)
            except (OSError, ValueError):
                pass
        badge.pack(side="left", padx=(0, 6))
        tk.Label(identity, text=name[:28], bg=BG, fg=FG, font=(FONT, 10, "bold"), anchor="w").pack(side="left")
        tk.Label(info, text=bal, bg=BG, fg=SUCCESS, font=(FONT, 10, "bold"), anchor="w").pack(fill="x")
        actions = tk.Frame(self.account, bg=BG)
        actions.pack(anchor="w", pady=(4, 0))
        btn(actions, "Mon compte", lambda: webbrowser.open(weechat_account.SITE + "/credits"), bg=PANEL).pack(side="left", padx=(0, 4))
        btn(actions, "Mon profil", lambda: webbrowser.open(weechat_account.SITE + "/parametres"), bg=PANEL).pack(side="left", padx=4)
        btn(actions, "Actualiser", self.load_balances, bg=PANEL).pack(side="left", padx=4)
        btn(actions, "Déconnexion", self.logout, bg=PANEL).pack(side="left", padx=4)

    def load_balances(self):
        self.root.after(0, self.render_account)

        def job():
            try:
                session = self.live()
                owner = session.get("user", {}).get("id")
                try:
                    profile = weechat_account.profile(session)
                except weechat_account.AuthError:
                    profile = None
                def apply_profile():
                    if (self.session or {}).get("user", {}).get("id") == owner and profile:
                        self.account_profile = profile
                self.root.after(0, apply_profile)
                p, s = weechat_account.balances(session)
                self.license = weechat_account.has_license(self.session)
                studio = weechat_account.studio_seconds(self.session)
                self.studio_enabled = studio is not None
                text = "Diffusion en boucle : temps indisponible" if studio is None else f"Temps de boucle restant : {studio // 3600} h {(studio % 3600) // 60} min"
                self.root.after(0, lambda: self.studio_balance_lbl.config(text=text))
                try:
                    state = weechat_account.stream_pass(self.session)
                    self.root.after(0, lambda: self.render_pass(state))
                except weechat_account.AuthError:
                    pass
                self.root.after(0, lambda: self.render_account(p, s))
            except weechat_account.AuthError as exc:
                self.log(f"Soldes indisponibles : {exc}")
        threading.Thread(target=job, daemon=True).start()

    def logout(self):
        self.stop.set()
        self.preview_stop.set()
        self.clear_conversation()
        self.dialog_names = {"me": "Moi", "other": "Interlocuteur"}
        self.voice_names = dict(weechat_voice.VOICES)
        self.voice_previews = {}
        weechat_account.sign_out()
        self.session = None
        self.account_profile = None
        self.account_photo = None
        self.license = False
        self.set_voice("none")
        self.subtitles.hide()
        self.render_account()

    def login_dialog(self):
        d = tk.Toplevel(self.root, bg=PANEL)
        d.title("Connexion Weechat")
        d.geometry("380x380")
        d.transient(self.root)
        d.grab_set()
        lbl(d, "Connexion à votre compte Weechat", size=12, bold=True).pack(pady=(16, 4))
        err = lbl(d, "", fg="#ff7a7a", wraplength=330)

        def google(*_):
            err.config(text="Terminez la connexion dans votre navigateur…")

            def job():
                try:
                    s = weechat_account.sign_in_google(webbrowser.open)
                    self.session = s
                    self.root.after(0, d.destroy)
                    self.load_balances()
                except weechat_account.AuthError as exc:
                    self.root.after(0, lambda: err.config(text=str(exc)))
            threading.Thread(target=job, daemon=True).start()
        btn(d, "Continuer avec Google", google).pack(fill="x", padx=24, pady=(8, 4))
        lbl(d, "ou avec l'email et le mot de passe du site :", fg=MUTED).pack(pady=(6, 0))
        lbl(d, "Email").pack(anchor="w", padx=24, pady=(12, 0))
        em = tk.Entry(d, font=(FONT, 11))
        em.pack(fill="x", padx=24)
        lbl(d, "Mot de passe").pack(anchor="w", padx=24, pady=(8, 0))
        pw = tk.Entry(d, show="•", font=(FONT, 11))
        pw.pack(fill="x", padx=24)
        err.pack(pady=4)

        def go(*_):
            err.config(text="Connexion…")

            def job():
                try:
                    s = weechat_account.sign_in(em.get().strip(), pw.get())
                    self.session = s
                    self.root.after(0, d.destroy)
                    self.load_balances()
                except weechat_account.AuthError as exc:
                    self.root.after(0, lambda: err.config(text=str(exc)))
            threading.Thread(target=job, daemon=True).start()
        btn(d, "Se connecter", go).pack(fill="x", padx=24)
        pw.bind("<Return>", go)
        em.focus_set()

    def log(self, msg):
        try:
            with open(os.path.join(os.path.expanduser("~"), "Desktop", "weechat_log.txt"), "a",
                      encoding="utf-8") as fh:
                fh.write(time.strftime("%H:%M:%S ") + str(msg) + "\n")
        except OSError:
            pass
        self.root.after(0, lambda: self.status.config(text=msg))

    def refresh_cable(self):
        """Vérification locale du périphérique, sans capture ni ouverture d'appel."""
        found = weechat_voice.cable_output() is not None
        self.cable_status.config(
            text="✓ VB-CABLE détecté" if found else "VB-CABLE non détecté",
            fg=SUCCESS if found else WARN)

    def show_voice(self):
        """Les réglages de voix n'apparaissent que dans le mode Voix & Traduction."""
        if self.mode.get() == "voice":
            self.voice_box.pack(fill="x", padx=10, pady=2, after=self.voice_bar)
            self.conversation.pack(fill="both", expand=True, padx=10, pady=(4, 6), after=self.voice_box)
            self.mode_hint.config(text="Voix & Traduction : l’avatar suit vos mouvements ; votre interlocuteur entend "
                                       "la voix choisie dans la langue sélectionnée. VB-CABLE est nécessaire.")
            self.refresh_cable()
            self.load_voice()
        else:
            self.voice_box.pack_forget()
            self.conversation.pack_forget()
            self.mode_hint.config(text="Visuel : l’avatar suit vos mouvements, sans traduction de voix. Dans l’application "
                                       "d’appel, choisissez Weechat Camera et votre micro habituel. VB-CABLE n’est pas nécessaire.")

    def voice_choice(self):
        """Réglages du mode Voix & Traduction : (langue parlée, langue entendue, voix), ou None s'ils sont incomplets."""
        codes = {name: code for code, name in weechat_voice.LANGUAGES.items()}
        source, target = codes.get(self.speak.get()), codes.get(self.hear.get())
        if not source or not target or source == target:
            messagebox.showwarning("Weechat", "Choisissez deux langues différentes : celle que vous parlez et celle "
                                              "que votre interlocuteur entend.")
            return None
        if weechat_voice.cable_output() is None:
            messagebox.showwarning("Weechat", weechat_voice.CABLE_MISSING)
            return None
        # "custom" : la voix importée du compte, remise par le site à l'ouverture de l'appel.
        return source, target, self.voice_names.get(self.voice.get(), "custom"), bool(self.captions.get())

    def caption_consent(self):
        if self.busy():
            self.captions.set(not self.captions.get())
            messagebox.showinfo("Weechat", "Choisissez la traduction des réponses avant de démarrer l’appel.")
            return
        if self.captions.get() and not messagebox.askyesno("Weechat", "Pour traduire ses réponses, le son joué sur votre PC est envoyé au service de traduction, sans enregistrement.\n\n"
                                                         "Informez votre interlocuteur. Coupez les autres applications sonores et choisissez le même casque dans Windows et WhatsApp.\n\nActiver la traduction de ses réponses ?"):
            self.captions.set(False)

    # ---------- Voix importée ----------
    VOICE_NOTES = {
        "none": "30 s minimum · une seule personne",
        "pending": "Préparation de votre voix… (une à deux minutes)",
        "ready": "Voix prête · choisissez « Ma voix importée »",
        "rejected": "Fichier refusé : il faut 30 s minimum, une seule personne et pas de bruit de fond.",
    }
    VOICE_ERRORS = {
        "full": "Toutes les places de voix importées sont prises pour le moment. Réessayez plus tard.",
        "license_required": "L'import d'une voix est réservé aux comptes avec la licence Weechat Camera.",
        "unauthorized": "Session expirée : reconnectez-vous.",
        "offline": "Connexion Internet perdue.",
        "upload": "L'envoi du fichier a échoué. Réessayez.",
        "busy": "Une autre voix est en cours de préparation. Réessayez dans un instant.",
    }

    def set_voice(self, status, note=None):
        """Affiche l'état de la voix importée et l'ajoute (ou la retire) de la liste des voix."""
        names = list(self.voice_names) + ([weechat_voice.MY_VOICE] if status == "ready" else [])
        self.voice.config(values=names)
        if self.voice.get() not in names:
            self.voice.set(names[0])
        self.own_lbl.config(text=note or self.VOICE_NOTES.get(status, self.VOICE_NOTES["none"]),
                            fg=SUCCESS if status == "ready" else WARN if note or status == "rejected" else MUTED)
        self.import_btn.config(text="Remplacer ma voix…" if status == "ready" else "Importer ma voix…",
                               state="disabled" if status == "pending" else "normal")
        if status == "ready":
            self.drop_btn.pack(side="left", padx=6)
        else:
            self.drop_btn.pack_forget()

    def voice_job(self, work):
        """Lance `work` hors de la fenêtre ; il renvoie l'état de la voix, ou lève ChargeError."""
        owner = (self.session or {}).get("user", {}).get("id")
        def job():
            try:
                status, note = work(), None
            except weechat_account.ChargeError as exc:
                status, note = "none", self.VOICE_ERRORS.get(exc.code, "Le service de voix ne répond pas. Réessayez.")
            except weechat_account.AuthError as exc:
                status, note = "none", str(exc)
            except Exception:
                status, note = "none", "Impossible de préparer la voix. Réessayez."
            def apply():
                if (self.session or {}).get("user", {}).get("id") == owner:
                    self.set_voice(status, note)
            self.root.after(0, apply)
        threading.Thread(target=job, daemon=True).start()

    def load_voice(self):
        if self.session:
            self.voice_job(lambda: weechat_account.voice_clone(self.live(), "status").get("status", "none"))
            owner = (self.session or {}).get("user", {}).get("id")
            def catalogue():
                try:
                    data = weechat_account.voice_clone(self.live(), "catalogue")
                except Exception:
                    return
                def apply():
                    if owner != (self.session or {}).get("user", {}).get("id") or self.busy():
                        return
                    for item in data.get("voices", []):
                        if item.get("group") != "mine" and isinstance(item.get("id"), str) and isinstance(item.get("name"), str):
                            self.voice_names[item["name"]] = item["id"]
                    self.voice_previews = data.get("previews", {})
                    self.voice.config(values=list(self.voice_names) + ([weechat_voice.MY_VOICE] if self.drop_btn.winfo_manager() else []))
                self.root.after(0, apply)
            threading.Thread(target=catalogue, daemon=True).start()

    def import_voice(self):
        if self.busy():
            messagebox.showwarning("Weechat", "Arrêtez l'appel avant de remplacer votre voix.")
            return
        if not self.session:
            messagebox.showwarning("Weechat", "Connectez-vous à votre compte Weechat pour importer une voix.")
            return
        path = filedialog.askopenfilename(filetypes=[("Audio", "*.mp3 *.wav *.m4a *.flac")])
        if not path:
            return
        try:
            kind, mime = weechat_voice.check_sample(path)
        except weechat_voice.VoiceError as exc:
            messagebox.showwarning("Weechat", str(exc))
            return
        lang = {name: code for code, name in weechat_voice.LANGUAGES.items()}[self.speak.get()]
        if lang not in weechat_voice.SAMPLE_LANGS:
            messagebox.showwarning("Weechat", f"Une voix ne peut pas être importée en {self.speak.get()}. "
                                              "Choisissez dans « Ma langue » la langue parlée dans le fichier.")
            return
        if not messagebox.askyesno("Weechat", f"La personne du fichier parle : {self.speak.get()} (réglage « Ma langue »).\n\n"
                                              "Je confirme avoir l'accord de la personne dont j'importe la voix.\n"
                                              "Cette voix remplacera celle déjà importée sur mon compte."):
            return
        self.set_voice("pending", "Envoi du fichier…")

        def work():
            reply = weechat_account.voice_clone(self.live(), "import", type=kind, lang=lang)
            weechat_account.upload_sample(reply["upload"], path, mime)
            self.root.after(0, lambda: self.set_voice("pending"))
            for _ in range(60):  # la préparation prend d'ordinaire moins d'une minute
                time.sleep(3)
                status = weechat_account.voice_clone(self.live(), "status").get("status", "none")
                if status != "pending":
                    return status
            return "pending"
        self.voice_job(work)

    def drop_voice(self):
        if self.busy():
            messagebox.showwarning("Weechat", "Arrêtez l'appel avant de supprimer votre voix.")
            return
        if not messagebox.askyesno("Weechat", "Supprimer votre voix importée ?"):
            return

        def work():
            weechat_account.voice_clone(self.live(), "delete")
            return "none"
        self.voice_job(work)

    def pick(self):
        if self.busy():
            messagebox.showinfo("Weechat", "Arrêtez la session avant de changer l’avatar.")
            return
        path = filedialog.askopenfilename(filetypes=[("Images", "*.jpg *.jpeg *.png *.webp")])
        if path:
            import weechat_cloud
            img = weechat_cloud.read_image(path)
            if img is None:
                messagebox.showwarning("Weechat", "Photo illisible : choisissez une image JPG, PNG ou WebP.")
                return
            saved = weechat_library.save_import("avatars", path)
            self.set_avatar(saved, img)
            self.selected = "mine-" + os.path.splitext(os.path.basename(saved))[0]
            self.reload_pictures()

    def pick_video(self):
        if self.busy():
            return
        path = filedialog.askopenfilename(filetypes=[("Vidéos", "*.mp4 *.mov *.avi *.mkv *.webm")])
        if path:
            self.video = path
            self.video_lbl.config(text=path)
            size = weechat_studio.video_size(path)
            self.video_tip.config(text=weechat_studio.advice(*size) if size else "Vidéo illisible : choisissez un fichier MP4.")
            self.update_video_preview()

    def allowed(self):
        """Connexion + licence obligatoires avant toute diffusion dans Weechat Camera."""
        if not self.session:
            messagebox.showwarning("Weechat", "Connectez-vous à votre compte Weechat pour utiliser la caméra.")
            return False
        try:
            self.license = weechat_account.has_license(self.live())
        except weechat_account.AuthError as exc:
            messagebox.showwarning("Weechat", f"Vérification de la licence impossible : {exc}")
            return False
        if not self.license:
            if messagebox.askyesno("Weechat", "La licence Weechat Camera (10 000 FCFA, à vie) est requise.\n"
                                              "Ouvrir la page d'achat ?"):
                webbrowser.open(weechat_account.SITE + "/credits#camera")
            return False
        return True

    def meter(self, service, stop, floor=LOW_POINTS):
        """Débite un bloc de 10 s avant chaque période ; arrête la diffusion si refusé.
        `stop` est l'événement propre à cette session : il est levé dès que le
        moteur s'arrête (clic, erreur ou fin), donc aucun débit sans diffusion."""
        sid, block, warned = str(uuid.uuid4()), 0, False
        msgs = {"insufficient": "Temps de boucle épuisé. Prenez un Pass Weechat Streaming depuis votre compte Weechat." if service == "studio_diffusion" else "Solde de points épuisé. Consultez votre compte Weechat.",
                "license_required": "Licence Weechat Camera requise.",
                "unauthorized": "Session expirée : reconnectez-vous.",
                "offline": "Connexion Internet perdue : diffusion arrêtée.",
                "failed": "Débit refusé par le serveur : diffusion arrêtée."}
        while not stop.is_set():
            try:
                bal = weechat_account.charge_block(self.live(), service, sid, block)
            except weechat_account.ChargeError as exc:
                if exc.code == "unauthorized":
                    s = weechat_account.restore()
                    if s:
                        self.session = s
                        continue
                stop.set()
                self.log(msgs.get(exc.code, msgs["failed"]))
                message = msgs.get(exc.code, msgs["failed"])
                self.root.after(0, lambda m=message: messagebox.showwarning("Weechat", m))
                break
            self.root.after(0, self.load_balances)
            # Alerte préventive : moins d'environ 60 s d'appel restantes (120 points).
            threshold = 60 if service == "studio_diffusion" and getattr(self, "studio_enabled", False) else floor
            low = bal is not None and int(bal) < threshold
            if low and not warned:
                warned = True
                self.log("⚠ Moins d'une minute d'appel restante : rechargez pour ne pas être coupé.")
                self.root.after(0, self.low_balance_alert)
            elif not low:
                warned = False
            block += 1
            stop.wait(10)

    def low_balance_alert(self):
        """Fenêtre non bloquante : l'appel continue pendant la recharge."""
        d = tk.Toplevel(self.root); d.title("Weechat — solde faible"); d.configure(bg=PANEL)
        d.attributes("-topmost", True); d.resizable(False, False)
        lbl(d, "⚠ Il vous reste moins d'une minute d'appel.", fg=WARN, size=11, bold=True).pack(padx=20, pady=(16, 4))
        lbl(d, "Rechargez maintenant : votre appel continue pendant le paiement.").pack(padx=20, pady=(0, 12))
        row = tk.Frame(d, bg=PANEL); row.pack(pady=(0, 16))
        btn(row, "Recharger maintenant", lambda: (webbrowser.open(weechat_account.SITE + "/credits"), d.destroy())).pack(side="left", padx=6)
        btn(row, "Plus tard", d.destroy, bg="#33406a").pack(side="left", padx=6)

    def new_session(self):
        """Nouvel événement d'arrêt par session : un ancien compteur ne peut jamais repartir."""
        self.stop.set()
        self.stop_mirror()  # la webcam doit être libre : pendant l'appel, c'est la liaison vidéo qui l'utilise
        self.stop = threading.Event()
        self.preview_stop.set()
        self.clear_conversation()
        self.dialog_call = self.stop
        if self.page == "voice":
            for box in (self.speak, self.hear, self.voice):
                box.config(state="disabled")
            self.root.after(3000, lambda call=self.stop: self.unlock_voice(call))
        return self.stop

    def stop_mirror(self):
        """Arrête l'aperçu continu de la webcam et attend qu'elle soit libérée."""
        self.mirror_stop.set()
        t = self.mirror_thread
        if t is not None and t.is_alive() and t is not threading.current_thread():
            t.join(3)
        self.mirror = None

    def start_meter(self, service, stop, floor=LOW_POINTS):
        threading.Thread(target=self.meter, args=(service, stop, floor), daemon=True).start()

    def start_call(self, call, voice):
        """Première image d'avatar reçue : le débit démarre, puis la voix traduite si ce mode est choisi."""
        self.start_meter("swap_live", call, LOW_VOICE_POINTS if voice else LOW_POINTS)
        if voice:
            threading.Thread(target=self.run_voice, args=(call, voice), daemon=True).start()
            if voice[3]:
                threading.Thread(target=self.run_captions, args=(call, voice), daemon=True).start()

    def note(self, msg):
        """Message à l'écran seulement : les paroles de l'appel ne sont jamais écrites dans un fichier."""
        self.root.after(0, lambda: self.status.config(text=msg))

    def voice_ticket(self, call, kind):
        """Accès remis par le site, une fois le premier bloc de l'appel payé ; None s'il est refusé."""
        for _ in range(8):
            if call.is_set():
                return None
            try:
                return weechat_account.voice_session(self.live(), kind)
            except weechat_account.ChargeError as exc:
                if exc.code != "not_in_call":
                    return None
                call.wait(2)
        return None

    def run_captions(self, call, voice):
        """Sous-titres de l'interlocuteur : un confort. S'ils tombent, l'appel et la voix continuent."""
        import asyncio
        source, target = voice[0], voice[1]
        self.caption_call = call
        def show(text):
            if self.caption_call is call and not call.is_set():
                self.subtitles.show(text)   # lisible par-dessus l'application d'appel
                self.add_dialog(call, "other", "heard", text)
        call.wait(3)  # la voix d'abord
        ticket = self.voice_ticket(call, "captions")
        try:
            if not ticket or not ticket.get("ok"):
                raise weechat_voice.VoiceError("Sous-titres indisponibles pour cet appel.")
            # L'interlocuteur parle la langue qu'il entend ; ses paroles sont affichées dans la langue de l'utilisateur.
            asyncio.run(weechat_voice.captions(ticket, target, source, call,
                                               on_text=lambda text: self.root.after(0, lambda: show(text)),
                                               on_original=lambda text: self.root.after(0, lambda: self.add_dialog(call, "other", "said", text))))
        except weechat_voice.VoiceError as exc:
            if not call.is_set():
                self.note(f"{exc} L'appel et la voix traduite continuent.")
        except Exception:
            pass
        finally:
            def hide():
                if self.caption_call is call:
                    self.subtitles.hide()
            self.root.after(0, hide)

    VOICE_STOPPED = "La voix traduite s'est interrompue : appel arrêté, le débit des points est stoppé."

    def run_voice(self, call, voice):
        """Voix traduite d'un appel. Sans elle, l'appel est arrêté : jamais de tarif voix sans voix."""
        import asyncio
        source, target, voice_id = voice[:3]
        ticket = self.voice_ticket(call, "voice")
        if call.is_set():
            return
        message = self.VOICE_STOPPED
        if ticket and ticket.get("ok") and voice_id == "custom":
            voice_id = ticket.get("voice")
            if not voice_id:
                ticket, message = None, "Votre voix importée n'est plus disponible : réimportez-la ou choisissez une autre voix. Appel arrêté, le débit des points est stoppé."
        if ticket and ticket.get("ok"):
            try:
                asyncio.run(weechat_voice.run(
                    ticket, source, target, voice_id, call,
                    on_text=lambda kind, text: self.root.after(0, lambda: self.add_dialog(call, "me", kind, text)),
                    on_ready=lambda: self.log("Voix traduite active : parlez, votre interlocuteur vous entend dans sa langue.")))
            except weechat_voice.VoiceError as exc:
                message = f"{exc} Appel arrêté, le débit des points est stoppé."
            except Exception:
                pass
        if not call.is_set():
            call.set()
            self.log(message)

    def size_camera(self, width):
        """A true 16:9 self-view on both live screens, never a flattened translation strip."""
        full = max(90, int((width - 24) * 9 / 16))
        self.cam_box.config(height=full)

    def clear_conversation(self):
        self.dialog_rows = {}
        self.dialog_turns = []
        self.dialog_call = None
        if hasattr(self, "dialog_text"):
            self.dialog_text.config(state="normal")
            self.dialog_text.delete("1.0", "end")
            self.dialog_text.insert("end", "Vos paroles et les réponses traduites apparaîtront ici.\nActivez les réponses avec votre accord. Aucun échange n’est enregistré.", "hint")
            self.dialog_text.config(state="disabled")

    def size_dialog(self, event):
        """Reserve space on the opposite side, including wrapped lines."""
        gap = max(28, int(event.width * .15))
        self.dialog_text.tag_configure("me", lmargin1=gap, lmargin2=gap, rmargin=6)
        self.dialog_text.tag_configure("other", lmargin1=6, lmargin2=6, rmargin=gap)

    def set_dialog_names(self, me, other):
        # Local display labels only: never transmitted, saved or treated as verified identity.
        self.dialog_names = {who: " ".join(value.split())[:32] or fallback
                             for who, value, fallback in (("me", me, "Moi"), ("other", other, "Interlocuteur"))}
        if self.dialog_turns:
            self.render_conversation()

    def personalize_dialog(self):
        d = tk.Toplevel(self.root, bg=PANEL)
        d.title("Personnaliser l’échange")
        d.transient(self.root)
        d.resizable(False, False)
        lbl(d, "Noms affichés dans ce logiciel uniquement", bold=True).pack(padx=18, pady=(14, 6))
        fields = []
        for who, title in (("me", "Mon nom"), ("other", "Nom de mon interlocuteur")):
            lbl(d, title, fg=MUTED).pack(anchor="w", padx=18, pady=(8, 2))
            entry = ttk.Entry(d, width=36)
            entry.insert(0, self.dialog_names[who])
            entry.pack(fill="x", padx=18)
            fields.append(entry)
        lbl(d, "32 caractères maximum · rien n’est enregistré", fg=MUTED, size=9).pack(padx=18, pady=10)
        def apply():
            self.set_dialog_names(fields[0].get(), fields[1].get())
            d.destroy()
        btn(d, "Appliquer", apply, bg=OK).pack(fill="x", padx=18, pady=(0, 14))
        d.bind("<Return>", lambda e: apply())
        d.bind("<Escape>", lambda e: d.destroy())
        fields[0].focus_set()

    def toggle_voice_tools(self):
        if self.voice_tools.winfo_manager():
            self.voice_tools.pack_forget()
            self.voice_tools_btn.config(text="Voix…")
        else:
            self.voice_tools.pack(fill="x", after=self.voice_actions, pady=3)
            self.voice_tools_btn.config(text="Fermer")

    def add_dialog(self, call, who, kind, text):
        # Late callbacks cannot contaminate the next call or another account.
        if call is not self.dialog_call or call.is_set() or self.page != "voice":
            return
        if kind not in ("said", "heard") or who not in ("me", "other"):
            return
        if kind == "said" or who not in self.dialog_rows:
            row = {"who": who, "said": "", "heard": ""}
            self.dialog_rows[who] = row
            self.dialog_turns.append(row)
            self.dialog_turns = self.dialog_turns[-80:]
        self.dialog_rows[who][kind] = text[:4000]
        self.render_conversation()

    def render_conversation(self):
        # Keep a paired original/translation together, never mix the two speakers.
        self.dialog_text.config(state="normal")
        self.dialog_text.delete("1.0", "end")
        for row in self.dialog_turns:
            person = row["who"]
            name = self.dialog_names[person]
            initials = "".join(word[0] for word in name.split()[:2]).upper()
            language = self.speak.get() if person == "me" else self.hear.get()
            self.dialog_text.insert("end", f"[{initials}] {name} · {language}\n", (person, person + "_name"))
            if row["said"]:
                self.dialog_text.insert("end", "Original : " + row["said"] + "\n", person)
            if row["heard"]:
                target = self.hear.get() if person == "me" else self.speak.get()
                self.dialog_text.insert("end", "Traduction · " + target + "\n" + row["heard"] + "\n", (person, "translation"))
            self.dialog_text.insert("end", "\n", "hint")
        self.dialog_text.see("end")
        self.dialog_text.config(state="disabled")

    def choose_natural_voice(self):
        if self.busy():
            messagebox.showinfo("Weechat", "Arrêtez l’appel avant de changer ou d’écouter une voix.")
            return
        d = tk.Toplevel(self.root, bg=PANEL)
        d.title("Voix naturelles · écouter avant de choisir")
        d.geometry("460x570")
        lbl(d, "Choisissez la voix que votre interlocuteur entendra", bold=True, wraplength=420, justify="left").pack(fill="x", padx=12, pady=10)
        self.preview_note = lbl(d, "Extraits existants · écoute sur ce PC seulement", fg=MUTED, wraplength=410, justify="left")
        self.preview_note.pack(fill="x", padx=12)
        def close():
            self.preview_stop.set()
            d.destroy()
        d.protocol("WM_DELETE_WINDOW", close)
        btn(d, "Arrêter l’écoute", lambda: self.preview_stop.set(), bg=PANEL).pack(side="bottom", fill="x", padx=12, pady=8)
        content = self.scroll_settings(d)
        for name, ident in self.voice_names.items():
            row = tk.Frame(content, bg=PANEL)
            row.pack(fill="x", padx=10, pady=5)
            lbl(row, name, bold=True, wraplength=210, justify="left").pack(side="left", fill="x", expand=True)
            def select(n=name):
                self.voice.set(n)
                close()
            btn(row, "Choisir", select, bg=OK, padx=6, pady=3).pack(side="right")
            btn(row, "Écouter", lambda i=ident: self.listen_voice(i, d), bg="#33406a", padx=6, pady=3).pack(side="right", padx=4)
        if not self.voice_previews:
            self.preview_note.config(text="Connectez-vous et actualisez l’écran pour charger les extraits. Aucun son n’est généré à vos frais.")

    def listen_voice(self, ident, dialog):
        self.preview_stop.set()
        stop = self.preview_stop = threading.Event()
        code = {name: code for code, name in weechat_voice.LANGUAGES.items()}.get(self.hear.get(), "fr")
        samples = self.voice_previews.get(ident, {})
        language = code if samples.get(code) else "fr"
        path = samples.get(language)
        if not path:
            self.preview_note.config(text="Pas d’extrait disponible pour cette voix. Vous pouvez la choisir sans écoute.")
            return
        self.preview_note.config(text="Extrait en " + weechat_voice.LANGUAGES[language] + " · écoute privée")
        def work():
            try:
                weechat_voice.play_preview(weechat_account.SITE + path, stop)
            except Exception as exc:
                message = str(exc) if isinstance(exc, weechat_voice.VoiceError) else "Impossible de lire l’extrait. Vérifiez votre connexion et votre casque."
                def show():
                    if dialog.winfo_exists() and self.preview_stop is stop:
                        self.preview_note.config(text=message)
                self.root.after(0, show)
        threading.Thread(target=work, daemon=True).start()

    def busy(self):
        return self.worker is not None and self.worker.is_alive()

    def unlock_voice(self, call):
        """Languages and voice are fixed for a call; they open again once it has ended. The exchange stays readable until the next call."""
        if call is not self.stop:
            return
        if self.busy():
            self.root.after(500, lambda: self.unlock_voice(call))
            return
        for box in (self.speak, self.hear, self.voice):
            box.config(state="readonly")

    def toggle_studio(self):
        if self.busy():
            self.stop.set()
            self.studio_btn.config(text="Diffuser en boucle")
            return
        if not self.video:
            messagebox.showwarning("Weechat", "Choisissez d'abord une vidéo dont vous avez les droits.")
            return
        if not self.allowed():
            return
        stop = self.new_session()
        self.previewing = False
        self.start_meter("studio_diffusion", stop)
        self.studio_btn.config(text="Arrêter la diffusion")
        self.btn.config(state="disabled")
        size, fill = weechat_studio.SIZES[self.video_size.get()], self.video_fit.current() == 1
        orientation = "portrait" if self.video_format.current() == 1 else "landscape"
        self.video_settings = (self.video_format.current(), self.video_fit.current(), self.video_size.current())

        def job():
            try:
                out = self.audio_out.get()
                weechat_studio.play(self.video, stop, log=self.log, on_frame=self.on_frame,
                                    audio_out=None if out == "Couper le son" else weechat_audio.targets(out, self.listen.get()),
                                    size=size, fill=fill,
                                    orientation=orientation)
            except Exception as exc:
                self.log(f"Erreur : {exc}")
            finally:
                stop.set()  # arrête le débit dès que la diffusion s'arrête
                self.root.after(0, lambda: (self.studio_btn.config(text="Diffuser en boucle"),
                                            self.btn.config(state="normal" if self.models else "disabled")))
        self.worker = threading.Thread(target=job, daemon=True)
        self.worker.start()

    def toggle_preview(self):
        """Lit la vidéo et son son sur ce PC seulement : rien n'entre dans Weechat Camera, aucun solde n'est débité."""
        if self.busy():
            if self.previewing:
                self.stop.set()
            else:
                messagebox.showinfo("Weechat", "La diffusion est en cours : l'image et le son sont déjà joués ici.")
            return
        if not self.video:
            messagebox.showwarning("Weechat", "Choisissez d'abord une vidéo.")
            return
        stop = self.new_session()
        self.previewing = True
        self.preview_btn.config(text="Arrêter l'aperçu")
        size, fill = weechat_studio.SIZES[self.video_size.get()], self.video_fit.current() == 1
        orientation = "portrait" if self.video_format.current() == 1 else "landscape"
        self.video_settings = (self.video_format.current(), self.video_fit.current(), self.video_size.current())

        def job():
            try:
                weechat_studio.play(self.video, stop, log=self.log, on_frame=self.on_frame, vcam_on=False,
                                    audio_out=weechat_audio.targets(None), size=size, fill=fill, orientation=orientation)
            except Exception as exc:
                self.log(f"Erreur : {exc}")
            finally:
                stop.set()
                self.root.after(0, lambda: self.preview_btn.config(text="Aperçu avec le son (gratuit)"))
        self.worker = threading.Thread(target=job, daemon=True)
        self.worker.start()

    def toggle_transform(self):
        if self.busy():
            self.stop.set()
            return
        if not self.session:
            messagebox.showwarning("Weechat", "Connectez-vous à votre compte Weechat pour utiliser la transformation.")
            return
        if not self.transform_video or not self.transform_face:
            messagebox.showwarning("Weechat", "Choisissez une photo du personnage ET une vidéo (15 s max) dont vous avez les droits.")
            return
        if os.path.getsize(self.transform_video) > 25 * 1024 * 1024:
            messagebox.showwarning("Weechat", "Vidéo trop lourde : 25 Mo et 15 secondes maximum.")
            return
        self.stop.clear()
        self.transform_btn.config(text="Arrêter le suivi")
        scenery = SCENERY[self.transform_scenery.get()]   # lu ici : Tk ne se lit pas depuis le fil de travail
        errors = {"insufficient": "Points insuffisants : rechargez sur weechat.online.",
                  "video_too_long": "La vidéo dépasse 15 secondes ou 25 Mo.",
                  "video_unreadable": "Vidéo illisible : utilisez un fichier MP4.",
                  "maintenance": "Service momentanément en maintenance. Réessayez plus tard.",
                  "provider_not_configured": "Service de transformation indisponible pour le moment.",
                  "offline": "Pas de connexion internet.",
                  "unauthorized": "Session expirée : reconnectez-vous."}

        def job():
            import urllib.request
            try:
                self.log("Envoi de la vidéo et de la photo au serveur Weechat…")
                r = weechat_account.start_character_swap(self.live(), self.transform_video, self.transform_face, scenery)
                if not r.get("ok"):
                    self.log(errors.get(r.get("error"), "La transformation a échoué (points remboursés si débités)."))
                    return
                self.log(f"Transformation lancée ({r.get('cost')} points). Génération en cours (1 à 3 minutes)…")
                ticket = r["providerJobId"]
                while not self.stop.is_set():
                    time.sleep(6)
                    st = weechat_account.character_swap_status(self.live(), ticket)
                    state = st.get("state")
                    if state == "completed" and st.get("resultUrls"):
                        dest = os.path.join(os.path.expanduser("~"), "Desktop",
                                            f"weechat-transformation-{int(time.time())}.mp4")
                        self.log("Téléchargement du résultat…")
                        urllib.request.urlretrieve(st["resultUrls"][0], dest)
                        self.video = dest
                        self.root.after(0, lambda: self.video_lbl.config(text=dest))
                        self.root.after(0, self.update_video_preview)
                        self.log(f"Terminé : {dest} — prêt dans « Diffusion en boucle ».")
                        return
                    if state == "failed":
                        refunded = " Vos points ont été remboursés." if st.get("refunded") else ""
                        self.log("La génération a échoué." + refunded + " Réessayez avec une autre vidéo.")
                        return
                    self.log("Génération en cours…")
                self.log("Suivi arrêté. La génération continue côté serveur.")
            except Exception as exc:
                self.log(f"Erreur : {exc}")
            finally:
                self.root.after(0, lambda: self.transform_btn.config(text="Lancer la transformation"))
        self.worker = threading.Thread(target=job, daemon=True)
        self.worker.start()

    CLOUD_REFUSED = {
        "license_required": "Licence Weechat Camera requise.",
        "insufficient": "Solde de points insuffisant pour démarrer. Rechargez votre compte Weechat.",
        "unauthorized": "Session expirée : reconnectez-vous.",
        "update_required": "Cette version de Weechat est trop ancienne : fermez puis rouvrez Weechat pour installer la mise à jour.",
        "busy": "Toutes les lignes vidéo sont occupées : réessayez dans une minute. Aucun point n'a été débité.",
        "avatar": "Cette photo d'avatar a été refusée : choisissez un portrait net, d'une seule personne.",
        "outfit": "La tenue importée (ou la photo d'avatar) a été refusée : retirez la tenue ou choisissez une autre image de vêtement. Aucun point n'a été débité.",
        "background": "Le décor importé (ou l’avatar) a été refusé : choisissez un autre arrière-plan ou revenez au décor de l’avatar. Aucun point débité.",
        "reference_limit": "Choisissez un décor importé OU une tenue importée, pas les deux. Aucun point débité.",
        "offline": "Connexion Internet indisponible : démarrage annulé, aucun point débité.",
        "voice_unavailable": "Le mode Voix & Traduction est momentanément fermé. Choisissez Swap Live Visuel. Aucun point n'a été débité.",
    }
    CLOUD_UNAVAILABLE = "Le Swap Live est momentanément indisponible. Réessayez dans quelques minutes, aucun point n'a été débité."
    RENEW_AFTER = 600  # un appel coupé par le service après ce délai est rouvert tout seul

    def open_live(self, sid, avatar, mode="visual", scene="avatar", outfit=None, resolution=None, background=None):
        """Demande au site d'ouvrir la session vidéo de ce compte. Aucun point n'est débité ici."""
        try:
            options = {"avatar": avatar, "mode": mode, "scene": scene, "outfit": outfit}
            if resolution is not None:
                options["resolution"] = resolution
            if background is not None:
                options["background"] = background
            r = weechat_account.cloud_session(self.live(), sid, **options)
        except weechat_account.ChargeError as exc:
            self.log(self.CLOUD_REFUSED.get(exc.code, self.CLOUD_UNAVAILABLE))
            return None
        live = r.get("live") if r.get("status") == "ready" else None
        if not live:
            self.log(self.CLOUD_UNAVAILABLE)
        return live

    def release_cloud(self, sid):
        """Ferme la session vidéo côté site dès la fin de l'appel : plus rien n'est compté ensuite."""
        def job():
            try:
                weechat_account.cloud_session(self.live(), sid, action="release")
            except Exception:
                pass
        threading.Thread(target=job, daemon=True).start()

    def toggle_cloud(self):
        voice = None
        if self.mode.get() == "voice":
            voice = self.voice_choice()
            if not voice:
                return
        mode = "voice" if voice else "visual"
        scene = self.scene.get()   # lu une fois : changer le bouton pendant l'appel ne change pas l'appel en cours
        resolution = self.live_resolution
        background_image = self.background.copy() if scene == "library" and self.background is not None else None
        if scene == "library" and (background_image is None or self.outfit):
            self.log(self.CLOUD_REFUSED["reference_limit"] if self.outfit else self.CLOUD_REFUSED["background"])
            return
        stop = self.new_session()
        self.log("Connexion au Swap Live… (environ 10 à 20 secondes, aucun point débité avant l'image)")
        self.btn.config(text="Arrêter")
        avatar_file, outfit_file, camera = self.face, self.outfit, self.cam.get()   # tenue lue une fois, comme le décor
        index = int(camera) if str(camera).isdigit() else getattr(self, "cam_index", None)
        sid = str(uuid.uuid4())

        def job():
            opened = False
            try:
                import asyncio
                import weechat_cloud, weechat_vidu
                avatar = weechat_cloud.encode_avatar(avatar_file)
                outfit = None
                if outfit_file:
                    try:
                        outfit = weechat_cloud.encode_avatar(outfit_file)
                    except RuntimeError:
                        self.log("Image de tenue illisible ou déplacée : importez-la de nouveau ou retirez-la. Aucun point n'a été débité.")
                        return
                background = weechat_cloud.encode_background(background_image) if background_image is not None else None
                camera_name = weechat_stream.camera_name(index)   # la webcam vérifiée à gauche, pas celle que le navigateur préfère
                while not stop.is_set():
                    live = self.open_live(sid, avatar, mode, scene, outfit, resolution, background)
                    if not live:
                        break
                    opened = True
                    if stop.is_set():
                        break
                    # Chaque session a son propre arrêt : son compteur s'arrête avec elle, et un débit refusé l'arrête.
                    call = threading.Event()
                    threading.Thread(target=lambda c=call: (stop.wait(), c.set()), daemon=True).start()
                    t0 = time.time()
                    try:
                        # Le débit des points ne commence qu'à la première image d'avatar reçue dans Weechat Camera.
                        outcome = asyncio.run(weechat_vidu.run(live, camera=camera, log=self.log, stop=call, on_frame=self.on_frame,
                                                               on_live=lambda c=call: self.start_call(c, voice),
                                                               on_local=lambda img, c=call: None if c.is_set() else setattr(self, "mirror", img),
                                                               fill=lambda: self.live_fill, camera_name=camera_name, smooth=lambda: self.live_smooth,
                                                               layout=lambda: (self.live_orientation, None), resolution=resolution))
                    finally:
                        halted = call.is_set()
                        call.set()
                    if outcome != "ended" or halted:
                        break
                    if time.time() - t0 < self.RENEW_AFTER:
                        self.log("Le service vidéo a mis fin à l'appel. Relancez le Swap Live ; le débit des points est stoppé.")
                        break
                    self.log("Renouvellement de la liaison vidéo : l'avatar revient dans quelques secondes…")
            except RuntimeError as exc:
                self.log(str(exc))
            except Exception:
                self.log(self.CLOUD_UNAVAILABLE)
            finally:
                stop.set()
                self.mirror = None  # l'appel est terminé : la liaison vidéo a rendu la webcam
                if opened:
                    self.release_cloud(sid)
                self.root.after(0, self.reset_start_button)
        self.worker = threading.Thread(target=job, daemon=True)
        self.worker.start()

    def open_fullscreen(self):
        """Enlarge only the local avatar preview; never open, meter or alter a call."""
        if self.page not in ("visual", "voice"):
            return
        if self.fullscreen_window is not None:
            self.fullscreen_window.lift()
            return
        win = tk.Toplevel(self.root)
        self.fullscreen_window = win
        win.title("Weechat — Avatar plein écran")
        win.configure(bg="black")
        win.geometry(f"{win.winfo_screenwidth()}x{win.winfo_screenheight()}+0+0")
        win.attributes("-fullscreen", True)
        self.fullscreen_view = tk.Label(win, bg="black", fg=FG, bd=0, padx=0, pady=0,
                                        text="Choisissez un avatar avant d'agrandir l'aperçu", font=(FONT, 14))
        self.fullscreen_view.pack(fill="both", expand=True)
        self.fullscreen_view.image = None
        win.bind("<Escape>", lambda e: self.close_fullscreen())
        self.fullscreen_view.bind("<Button-1>", lambda e: self.close_fullscreen())
        win.protocol("WM_DELETE_WINDOW", self.close_fullscreen)
        win.focus_set()

    def close_fullscreen(self):
        """Return to the original preview without stopping or restarting the session."""
        win = self.fullscreen_window
        self.fullscreen_window = self.fullscreen_view = None
        if win is not None:
            win.destroy()
            self.view.focus_set()

    def on_frame(self, img, fps):
        self.frame = (img, fps)

    def refresh(self):
        # A manual refresh (full-screen/testing) must not start a second repeating painter.
        pending = getattr(self, "refresh_timer", None)
        if pending is not None:
            self.root.after_cancel(pending)
            self.refresh_timer = None
        if not self.busy():
            self.frame = None  # appel terminé : l'écran revient à l'avatar choisi, pas à une image figée
        live, small = self.frame, self.mirror
        self.show_camera(small)
        self.update_scene_preview()
        self.resize_preview()
        if self.page == "stream" and self.source == "avatar" and not self.busy():
            self.source = None   # l'avatar s'est arrêté : revenir au choix de la source
            self.update_stream_buttons()
        on_air = self.page == "stream"
        streamed = None
        if on_air and live is None:
            if self.source == "camera" and small is not None:
                streamed = weechat_cloud.present(small, (960, 540), "portrait" if self.stream_format.current() == 1 else "landscape", self.stream_fit.current() == 0)
            elif self.source == "video":
                streamed = self.stream_still
        img = live[0] if live is not None else self.preview_video if self.page == "studio" else streamed if on_air else self.avatar if self.page in ("visual", "voice") else None
        if self.chooser is None:
            pass
        elif on_air and self.source is None and not self.busy():
            if not self.chooser.winfo_manager():
                self.chooser.place(relx=0.5, rely=0.5, anchor="center")
                self.chooser.lift()
        elif self.chooser.winfo_manager():
            self.chooser.place_forget()
        if live is None and img is self.avatar and img is not None:
            backdrop = self.background if self.scene.get() == "library" else small if self.scene.get() == "room" else None
            key = (id(img), self.live_orientation, self.live_fill, self.scene.get(), id(backdrop), id(self.avatar_mask))
            if getattr(self, "still_key", None) != key:   # recomposer seulement quand l'avatar ou son cadrage change
                composed = weechat_decor.compose(img, self.avatar_mask, backdrop)
                self.still, self.still_key = weechat_cloud.present(composed, weechat_cloud.CAMERA_SIZE, self.live_orientation, self.live_fill, None), key
            img = self.still
        target = self.fullscreen_view if self.fullscreen_view is not None else self.view
        if img is not None:
            fps = live[1] if live is not None else 0
            if self.fullscreen_view is not None:
                img = weechat_cloud.cover(img, (max(1, target.winfo_width()), max(1, target.winfo_height())))
            h, w = img.shape[:2]
            s = min(max(1, target.winfo_width()) / w, max(1, target.winfo_height()) / h)
            if s != 1.0:
                img = cv2.resize(img, (max(1, int(w * s)), max(1, int(h * s))),
                                 interpolation=cv2.INTER_AREA if s < 1.0 else cv2.INTER_LANCZOS4)
            rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            photo = ImageTk.PhotoImage(Image.fromarray(rgb), master=self.root)
            target.config(image=photo, text="")
            target.image = photo
            if live is not None:
                self.root.title(f"Weechat — {fps:.1f} img/s")
                if self.streaming:
                    self.badge.config(text=f"● EN DIRECT · {self.streaming} destination(s)", fg="#ff5a5a")
                else:
                    self.badge.config(text="● APERÇU sur ce PC · rien n'est diffusé" if self.previewing else f"● Weechat Camera active · {fps:.0f} img/s",
                                      fg=WARN if self.previewing else SUCCESS)
        if img is None:
            target.config(image="", text="Choisissez une vidéo" if self.page == "studio" else {"screen": "L'écran du PC sera diffusé", "camera": "Ouverture de la caméra…", "avatar": "Votre avatar arrive…"}.get(self.source, "") if self.page == "stream" else "Choisissez vos fichiers" if self.page == "transform" else "Choisissez un avatar")
            target.image = None
        ready = live is None and not self.busy() and self.avatar is not None and self.page in ("visual", "voice")
        if ready != bool(self.ready.winfo_manager()):
            if ready:
                self.ready.pack(side="left", fill="x", expand=True, before=self.scene_btn)
            else:
                self.ready.pack_forget()
        if not self.busy():
            self.previewing = False
            self.root.title("Weechat")
            self.badge.config(text="● VEILLE · avatar prêt" if ready else "● VEILLE", fg=MUTED)
        self.refresh_timer = self.root.after(40, self.refresh)

    def show_camera(self, small):
        """Cadre de la vraie webcam : image privée, jamais envoyée à Weechat Camera."""
        if small is None:
            if self.cam_view.image is not None:
                self.cam_view.config(image="")
                self.cam_view.image = None
            waiting = self.busy() and self.page in ("visual", "voice")
            self.cam_view.config(text="Votre caméra s'affiche dès que l'avatar est en direct…" if waiting else "")
            if waiting == bool(self.cam_btn.winfo_manager()):
                if waiting:
                    self.cam_btn.place_forget()
                else:
                    self.cam_btn.place(relx=0.5, rely=0.5, anchor="center")
            return
        if self.cam_btn.winfo_manager():
            self.cam_btn.place_forget()
        # Le cadre est rempli en entier, sans bandes noires ; une image haute garde plutôt le haut, où se trouve le visage.
        box = (max(1, self.cam_box.winfo_width()), max(1, self.cam_box.winfo_height()))
        shown = weechat_cloud.cover(weechat_cloud.trim_bars(small), box, top=0.3)
        photo = ImageTk.PhotoImage(Image.fromarray(cv2.cvtColor(shown, cv2.COLOR_BGR2RGB)), master=self.root)
        self.cam_view.config(image=photo, text="")
        self.cam_view.image = photo

    CAMERA_HELP = ("Comment débloquer la webcam :\n\n"
                   "1. Windows : Paramètres > Confidentialité et sécurité > Caméra.\n"
                   "   Activez « Accès à la caméra » et « Autoriser les applications de bureau ».\n"
                   "2. Fermez WhatsApp, Zoom, Teams, Meet ou tout logiciel qui utilise déjà la webcam.\n"
                   "3. Vérifiez le cache de la webcam et la touche caméra du clavier (F8/F10 selon le PC).\n"
                   "4. Choisissez un autre numéro de webcam ou « auto », puis refaites le test.\n\n"
                   "Ouvrir les réglages caméra de Windows maintenant ?")

    def show_check(self, text, fg):
        self.check_lbl.config(text=text, fg=fg)
        if self.page == "voice":
            self.status.config(text=text)

    def reset_check(self):
        self.cam_ok = None
        self.stop_mirror()
        self.show_check(text="Webcam non vérifiée : faites le test avant de démarrer.", fg=WARN)

    def check_camera(self):
        if self.busy():
            messagebox.showinfo("Weechat", "Arrêtez d'abord la diffusion en cours.")
            return
        self.stop_mirror()
        stop = self.mirror_stop = threading.Event()
        self.check_btn.config(state="disabled")
        self.show_check(text="Test de la webcam en cours (3 secondes)...", fg=MUTED)
        choice = self.cam.get()

        def job():
            try:
                cap, index = weechat_swap.open_camera(choice, self.log)
            except Exception as exc:
                self.root.after(0, lambda: self._camera_failed(str(exc)))
                return
            good, t0 = 0, time.time()
            try:
                while time.time() - t0 < 3 and not stop.is_set():
                    ok, f = cap.read()
                    if ok and f is not None:
                        if f.mean() > 12:
                            good += 1
                        self.mirror = cv2.flip(f, 1)
                if stop.is_set():
                    self.root.after(0, lambda: self.check_btn.config(state="normal"))
                    return
                if good < 5:
                    self.root.after(0, lambda: self._camera_failed(
                        "La webcam répond mais l'image reste noire."))
                    return
                self.root.after(0, lambda: self._camera_passed(index))
                # Aperçu continu : votre image reste visible dans son cadre jusqu'au démarrage d'un appel.
                while not stop.is_set():
                    ok, f = cap.read()
                    if ok and f is not None:
                        self.mirror = cv2.flip(f, 1)
                    else:
                        stop.wait(0.05)
            finally:
                cap.release()
                if self.mirror_stop is stop:
                    self.mirror = None

        self.mirror_thread = threading.Thread(target=job, daemon=True)
        self.mirror_thread.start()

    def _camera_passed(self, index):
        self.cam_ok, self.cam_index = self.cam.get(), index
        self.check_btn.config(state="normal")
        self.show_check(text=f"✓ Webcam {index} autorisée et fonctionnelle. Vous pouvez démarrer.", fg=SUCCESS)
        self.log("Webcam vérifiée : aperçu correct.")

    def _camera_failed(self, reason):
        self.cam_ok = None
        self.mirror = None
        self.check_btn.config(state="normal")
        self.show_check(text="✗ Webcam inaccessible : suivez le guide puis refaites le test.", fg=WARN)
        self.log(reason)
        if messagebox.askyesno("Weechat — webcam", reason + "\n\n" + self.CAMERA_HELP):
            try:
                os.startfile("ms-settings:privacy-webcam")
            except (OSError, AttributeError):
                pass

    def toggle(self):
        if self.worker and self.worker.is_alive():
            self.stop.set()
            self.reset_start_button()
            return
        if getattr(self, "cam_ok", None) != self.cam.get():
            messagebox.showwarning("Weechat", "Vérifiez d'abord votre webcam avec le bouton "
                                              "« Activer ma caméra ».")
            return
        if not self.face:
            messagebox.showwarning("Weechat", "Choisissez d'abord une photo de visage.")
            return
        if not self.allowed():
            return
        if self.session:  # compte connecté : Swap Live en ligne, le fournisseur reste invisible pour l'utilisateur
            self.toggle_cloud()
            return
        stop = self.new_session()
        self.start_meter("swap_live", stop)
        self.btn.config(text="Arrêter")
        self.log("Chargement du moteur IA (10 à 30 s)...")
        self.worker = threading.Thread(target=self.work, args=(stop,), daemon=True)
        self.worker.start()

    def work(self, stop):
        try:
            weechat_swap.run(self.face, camera=self.cam.get(), stop_event=stop,
                             log=self.log, preview=False, on_frame=self.on_frame, root=self.models)
        except Exception as exc:
            self.log(f"Erreur : {exc}")
        finally:
            stop.set()  # arrête le débit dès que le Swap Live s'arrête
            self.root.after(0, self.reset_start_button)

    def reset_start_button(self):
        self.btn.config(text="Démarrer avec la voix" if self.page == "voice" else "Démarrer le Swap Live")

    def prepare_models(self):
        """Téléchargement unique des modèles au premier lancement, reprise automatique."""
        self.models = weechat_models.models_root()
        if self.models:
            return
        self.btn.config(state="disabled")
        self.log("Premier lancement : téléchargement des modèles IA (une seule fois, ~830 Mo). "
                 "Vous pouvez fermer Weechat : il reprendra où il s'est arrêté.")

        def progress(label, have, total):
            if total:
                self.log(f"{label} : {have / 1e6:.0f} / {total / 1e6:.0f} Mo ({100 * have / total:.0f} %)")
            else:
                self.log(label)

        def job():
            try:
                self.models = weechat_models.ensure(progress, self.stop)
                self.log("Modèles prêts. Choisissez une photo puis cliquez sur Démarrer.")
                self.root.after(0, self.update_license)
            except Exception as exc:
                self.log(f"Erreur de téléchargement : {exc} — relancez Weechat pour reprendre.")
        threading.Thread(target=job, daemon=True).start()

    def close(self):
        self.live_stop.set()
        self.stop.set()
        self.mirror_stop.set()
        self.root.after(300, self.root.destroy)


if __name__ == "__main__":
    r = tk.Tk()
    a = App(r)
    a.prepare_models()

    def _update_ready(path):
        def ask():
            if a.worker is not None and a.worker.is_alive():
                a.log("Mise à jour prête : elle s'installera à la fermeture de Weechat.")
                a._pending_update = path
                return
            if messagebox.askyesno("Mise à jour Weechat",
                                   "Une nouvelle version de Weechat est prête.\n"
                                   "Installer maintenant ? Weechat redémarrera tout seul (environ 30 secondes)."):
                weechat_updater.install_and_quit(path)
            else:
                a._pending_update = path
                a.log("Mise à jour prête : elle s'installera à la fermeture de Weechat.")
        r.after(0, ask)

    weechat_updater.check_in_background(_update_ready, log=lambda m: r.after(0, lambda: a.log(m)))
    r.mainloop()
    if getattr(a, "_pending_update", None):
        weechat_updater.install_and_quit(a._pending_update)
