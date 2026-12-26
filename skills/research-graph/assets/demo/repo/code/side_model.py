"""Side loss of a rod with two heat transfer coefficients, one for the bare part and one under the sleeve. Made up for the demo."""


def side_loss(h_bare, h_sleeve, share_covered):
    return h_bare * (1 - share_covered) + h_sleeve * share_covered
