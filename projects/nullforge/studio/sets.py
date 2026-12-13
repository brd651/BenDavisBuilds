"""Prefabricated towers, ceramic socket housings and interior service bays."""

from form import *

navy = "153253"
teal = "578281"


def spin(m, col, profile, n=24, mat="alloy", p=1):
    m.loft(col, [(y, r, r, 0, 0) for y, r in profile], mat, n, power=p)


def citadel():
    m = Model()
    spin(
        m,
        navy,
        [
            (0, 4.85),
            (1, 5),
            (5.1, 4.75),
            (8, 4),
            (13, 3.65),
            (18, 3.87),
            (23, 2.69),
            (29, 1.61),
            (32, 1.1),
        ],
        32,
        "enamel",
        0.72,
    )
    for y, r in [(0, 5), (5, 4.65), (12, 4.02), (18, 4.34), (24, 2.87)]:
        spin(
            m,
            silver,
            [
                (y, r - 0.1),
                (y + 0.44, r + 0.31),
                (y + 0.78, r + 0.31),
                (y + 0.99, r - 0.56),
            ],
            32,
            p=0.72,
        )
    for y, r in [(8, 4.45), (19, 6.35), (26, 3.46)]:
        spin(
            m,
            slate,
            [
                (y - 1, 2.41),
                (y, r),
                (y + 0.5, r + 0.13),
                (y + 1.8, r + 0.03),
                (y + 2.35, r - 0.38),
                (y + 2.49, 2.3),
            ],
            28,
        )
        spin(m, "416370", [(y + 0.41, r + 0.16), (y + 1.69, r + 0.11)], 28, "glass")
        for k in range(16):
            a = k * pi / 8
            m.panel(
                white,
                (r * sin(a), y + 1.27, r * cos(a)),
                (0.138, 1.71, 0.53),
                "enamel",
                angle=a,
            )
        spin(
            m,
            brass,
            [(y + 0.14, r + 0.09), (y + 0.29, r + 0.2), (y + 0.38, r + 0.2)],
            28,
        )
    for k in range(8):
        a = k * pi / 4 + pi / 8

        def strut(y, r, w):
            return (sin(a) * r, y, cos(a) * r, w)

        m.sweep(
            white,
            [
                strut(0.1, 5.56, 0.66),
                strut(4.62, 5.5, 0.59),
                strut(6.36, 4.48, 0.54),
                strut(14, 4.47, 0.41),
                strut(19, 5.99, 0.36),
                strut(21, 6.48, 0.14),
            ],
            "enamel",
            n=8,
        )
        for dy in [3, 10, 17]:
            m.sweep(brass, [strut(dy, 5, 0.31), strut(dy + 1.21, 4.8, 0.31)], n=6)
        m.sweep(
            white,
            [
                strut(21, 5.77, 0.31),
                strut(25, 3.44, 0.36),
                strut(30, 2.33, 0.24),
                strut(34, 2.35, 0.026),
            ],
            "enamel",
        )
    spin(
        m, brass, [(29, 1.88), (31, 2.31), (32, 2.34), (33, 1.81), (34.3, 0.4), (39, 0)]
    )
    spin(m, ice, [(30, 2.19), (30.25, 2.31)], 24, "lamp")
    m.save("citadel")


def bank():
    m = Model()
    spin(
        m,
        slate,
        [(0, 4.1), (1, 4.3), (4, 3.91), (11, 3.77), (13, 3.33), (14, 0)],
        16,
        p=0.46,
    )
    for k in range(4):
        a = k * pi / 2

        def slab(x, y, d, w, h, t, c, f="alloy"):
            m.panel(
                c,
                (x * cos(a) + d * sin(a), y, d * cos(a) - x * sin(a)),
                (w, h, t),
                f,
                angle=a,
            )

        slab(0, 7.23, 3.96, 5.1, 9.31, 0.39, black)
        for j in range(8):
            y = 3.46 + j * 1.083
            slab(0, y, 4.218, 4.45, 0.794, 0.23, "385969", "glass")
            slab(0, y + 0.428, 4.31, 4.78, 0.094, 0.41, silver)
        for s in [-1, 1]:
            slab(s * 2.73, 6.3, 3.78, 0.676, 12.4, 1.16, "c6c3b0", "enamel")
            slab(s * 1.04, 7.34, 4.42, 0.126, 9.41, 0.142, brass)
        slab(0, 12.11, 3.92, 4.9, 0.5, 0.97, "79432a")
    spin(
        m,
        silver,
        [(12.46, 3.77), (13, 4.24), (13.5, 4.24), (14, 3.41), (14.2, 0.01)],
        16,
        p=0.5,
    )
    for j in range(4):
        m.panel(teal, (-2.1 + j * 1.4, 14.95, 0), (0.67, 2.07, 4.81), "enamel")
    m.save("bank")


def socket():
    m = Model()
    for s in [-1, 1]:
        m.sweep(
            silver,
            [
                (s * 2.73, 0, 0, 0.55),
                (s * 2.73, 2.4, 0, 0.527),
                (s * 1.96, 4.67, 0, 0.39),
                (s * 0.3, 5.17, 0, 0.27),
            ],
            n=8,
        )
        m.panel(navy, (s * 2.48, 1.34, -0.19), (0.66, 2.68, 1.31), "enamel")
        for j in range(6):
            m.panel(brass, (s * 2.48, 0.37 + j * 0.26, -0.89), (0.441, 0.096, 0.173))
        m.panel(ice, (s * 2.48, 2.211, -0.868), (0.238, 0.28, 0.08), "lamp")
    m.panel(black, (0, 2.22, 0.91), (4.79, 4.44, 0.4))
    for s in [-1, 1]:
        m.panel(slate, (s * 0.99, 1.99, 0.46), (1.96, 3.98, 0.64))
        m.panel("30495b", (s * 1.034, 2.27, 0.091), (1.519, 1.265, 0.3), "glass")
        m.panel("cea23c", (s * 0.513, 1.445, 0.11), (0.73, 0.14, 0.181))
    m.save("socket")


def chamber():
    m = Model()
    m.panel(slate, (0, 4.655, 0), (5.845, 9.331, 0.712))
    m.panel(black, (0, 4.946, -0.417), (5.401, 7.14, 0.36))
    for s in [-1, 1]:
        m.sweep(
            silver,
            [
                (s * 2.733, 0, -0.846, 0.34),
                (s * 2.73, 2.24, -0.499, 0.243),
                (s * 2.73, 8.26, -0.475, 0.259),
                (s * 2.73, 10.4, -3.216, 0.41),
            ],
            n=8,
        )
        m.sweep(
            "bc6b33",
            [
                (s * 2.32, 0, -0.664, 0.19),
                (s * 2.32, 7.64, -0.731, 0.157),
                (s * 2.11, 8.34, -0.87, 0.129),
                (s * 1.23, 8.626, -0.91, 0.14),
            ],
        )
        m.panel(white, (s * 1.86, 4.4, -0.67), (0.38, 5.91, 0.34), "enamel")
        for k in range(4):
            m.panel(brass, (s * 1.86, 2.37 + k * 0.443, -0.89), (0.376, 0.09, 0.29))
    for k in range(9):
        m.panel("596567", (0, 2.4 + k * 0.48, -0.725), (3.18, 0.296, 0.446), "alloy")
        m.panel(
            "8cdbc9" if k % 3 else "ffb148",
            (1.267, 2.4 + k * 0.48, -0.963),
            (0.265, 0.089, 0.1),
            "lamp",
        )
    m.panel(navy, (0, 1.13, -0.837), (4.89, 1.53, 1.314), "enamel")
    m.panel(white, (0, 7.37, -0.916), (3.45, 0.136, 0.41), "lamp")
    m.save("bay")


if __name__ == "__main__":
    citadel()
    bank()
    socket()
    chamber()


def processor():
    # Server fin stack on ceramic die. Compact 8-sided bands.
    m = Model()
    spin(
        m,
        "465646",
        [
            (0, 4.7),
            (0.67, 4.72),
            (1.4, 4.06),
            (5.39, 3.95),
            (6.4, 3),
            (14.5, 3),
            (15, 1.4),
            (15.41, 0.1),
        ],
        12,
        "enamel",
        0.56,
    )
    for j in range(9):
        y = 7 + j * 0.793
        r = 3.91 + 0.38 * cos(j * 0.56)
        spin(
            m,
            rust if j in [1, 7] else "89603c",
            [(y, 3.24), (y + 0.22, r), (y + 0.43, r), (y + 0.53, 3.24)],
            12,
            p=0.49,
        )
    for k in range(8):
        a = (k + 0.5) * pi / 4

        def p(y, r, b):
            return (r * sin(a), y, r * cos(a), b)

        m.sweep(
            "cc8743" if k % 2 else silver,
            [
                p(0, 4.18, 0.37),
                p(3, 4.44, 0.31),
                p(4.6, 4.41, 0.3),
                p(6.01, 4.96, 0.27),
                p(13.66, 4.87, 0.266),
                p(15.38, 3, 0.18),
                p(15.44, 1.15, 0.197),
            ],
            n=8,
        )
        m.sweep(slate, [p(1, 4.282, 0.489), p(2.44, 4.424, 0.461)], n=8)
    spin(m, "b88956", [(4, 4.28), (4.49, 4.39), (4.69, 4.22)], 12, p=0.58)
    m.save("fins")


def cell():
    m = Model()
    spin(
        m,
        "323353",
        [
            (0, 4.81),
            (0.48, 4.81),
            (1, 4.38),
            (4.189, 4.26),
            (6, 2.741),
            (11, 2.35),
            (13.33, 3.94),
            (14.653, 4),
            (15.35, 2),
            (15.36, 0.1),
        ],
        20,
        "enamel",
    )
    spin(
        m,
        "166653",
        [(6.969, 2.74), (7.2, 3.36), (8.7, 3.59), (10.713, 3.284), (11.498, 2.85)],
        24,
        "glass",
    )
    for y, r in [(1, 4.42), (5.31, 3.69), (12.18, 3.25), (14.44, 4)]:
        spin(
            m,
            silver,
            [
                (y, r - 0.36),
                (y + 0.11, r + 0.22),
                (y + 0.41, r + 0.23),
                (y + 0.53, r - 0.34),
            ],
            20,
        )
    for k in range(10):
        a = pi * 0.2 * k

        def p(y, r, w, b=0):
            return (sin(a + b) * r, y, cos(a + b) * r, w)

        m.sweep(
            "adbccc",
            [
                p(0.1, 4.23, 0.29),
                p(3.49, 4.477, 0.28),
                p(6.57, 3.813, 0.21, 0.19),
                p(8.969, 4.332, 0.246, 0.34),
                p(12.35, 3.624, 0.287, 0.59),
                p(14.652, 3.891, 0.31, 0.62),
            ],
            n=7,
        )
        m.sweep(
            ice,
            [p(7.99, 3.794, 0.064, 0.04), p(10.51, 3.602, 0.076, 0.36)],
            "lamp",
            n=5,
        )
    m.save("cell")


def terminal():
    m = Model()
    spin(
        m,
        "27323a",
        [(0, 4.8), (1.3, 4.36), (3.8, 4.366), (5.7, 3.32), (14, 3.1), (15, 0.3)],
        12,
        "enamel",
        0.52,
    )
    for s in [-1, 1]:
        for j in range(3):
            x = s * (1.82 + 0.87 * j)
            h = 16 - j * 1.913
            m.panel("8a3529" if j == 1 else "606765", (x, h / 2, 0), (0.718, h, 6.94))
            m.panel("dedbc0", (x, h - 0.641, 0), (0.773, 0.416, 7.21))
            m.panel("e5a247", (x, h - 0.94, -3.485), (0.481, 0.277, 0.13), "lamp")
        for j in range(6):
            m.panel(black, (0, 6.4 + 1.23 * j, s * 3.29), (3.144, 0.96, 0.57))
            m.panel("9aaeb0", (0, 6.794 + 1.23 * j, s * 3.52), (3.16, 0.197, 0.53))
        m.panel("944539", (s * 3.2, 3.269, 0), (2.22, 6.54, 8.16))
    m.save("lock")


if __name__ == "__main__":
    processor()
    cell()
    terminal()
