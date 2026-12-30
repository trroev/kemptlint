---
title: LF line endings
description: Why kemptlint ends lines with LF, not CRLF, and how to stop Git on Windows from changing them.
invisible: true
---

Windows traditionally ends lines with two characters (CRLF), macOS and Linux with one (LF). You can't see the difference, but a file that switches shows every line as changed in the diff. Git on Windows may check files out with CRLF; `* text=auto eol=lf` in `.gitattributes` stops that.
