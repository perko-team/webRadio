# רדיו להכל - מה משודר ומתי

# שידור חי מ-BUTT / מהטלפון (פורט 8005, mount: live)
live = input.harbor("live", port=8005, password="__LIVE_PASS__")

# מוזיקה ופינות מוקלטות. קבצים חדשים נקלטים אוטומטית
music = playlist(mode="randomize", reload_mode="watch", "/srv/radio/music")
shows = playlist(mode="randomize", reload_mode="watch", "/srv/radio/shows")

# פינה מוקלטת אחת אחרי כל 4 שירים
auto = rotate(weights=[1, 4], [shows, music])

# שידור חי קודם לכל. כשמתנתקים חוזרים לפלייליסט
radio = fallback(track_sensitive=false, [live, auto])
radio = mksafe(radio)

output.icecast(%mp3(bitrate=128),
  host="localhost", port=8000, password="__SRC_PASS__",
  mount="radio", name="__NAME__", description="__NAME__",
  radio)
