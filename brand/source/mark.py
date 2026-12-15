# YSB mark geometry on a 512 grid.
GREEN = "#006A4E"   # Bangladesh flag green
RED = "#E4313F"     # sun
DEEP = "#062E22"    # brand background
WHITE = "#FFFFFF"

LEFT_LEAF = "M256 302 C212 300 166 278 140 234 L122 196 C119 189 124 183 131 185 C186 199 230 230 256 270 Z"
def right_leaf():
    import re
    def mirror(m):
        x=float(m.group(1)); return f"{512-x:g} {m.group(2)}"
    return re.sub(r"(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)", mirror, LEFT_LEAF)

def symbol(green=GREEN, red=RED, tx=0, ty=0, s=1.0):
    """The sprout + sun, no tile."""
    return (f'<g transform="translate({tx} {ty}) scale({s})">'
            f'<circle cx="256" cy="152" r="60" fill="{red}"/>'
            f'<path d="{LEFT_LEAF}" fill="{green}"/><path d="{right_leaf()}" fill="{green}"/>'
            f'<rect x="239" y="272" width="34" height="176" rx="17" fill="{green}"/>'
            f'<rect x="239" y="272" width="34" height="34" fill="{green}"/>'
            '</g>')

def tile(fill=WHITE, green=GREEN, red=RED, tx=0, ty=0, s=1.0, r=116):
    return (f'<g transform="translate({tx} {ty}) scale({s})">'
            f'<rect width="512" height="512" rx="{r}" fill="{fill}"/>'
            f'{symbol(green, red)}</g>')
