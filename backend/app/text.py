import re
from datetime import date

BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
MONTHS = {m: i for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split(), start=1)}
NOISE = re.compile(r"\b(limited|ltd|co|company|int|intl)\b\.?")
NOT_NAME = re.compile(r"[^a-z0-9ঀ-৿]+")
RL = re.compile(r"^(?:RL|R/L|LICEN[CS]E|LIC)?(?:NO)?0*(\d{1,5})$")
OEP_DATE = re.compile(r"^(\d{1,2})[/\- ]([A-Za-z]{3})[A-Za-z]*[/\- ](\d{4})$")


def ascii_digits(value) -> str:
    return str(value or "").translate(BN_DIGITS)


def normalize_name(value) -> str:
    s = ascii_digits(value).lower().replace("&", " and ")
    s = NOT_NAME.sub(" ", NOISE.sub(" ", s))
    return " ".join(s.split())


def parse_rl(value) -> tuple[int, str] | None:
    s = re.sub(r"[\s\-_.#:]", "", ascii_digits(value).upper())
    m = RL.match(s)
    if not m or int(m.group(1)) == 0:
        return None
    n = int(m.group(1))
    return n, f"RL{n:04d}"


def parse_oep_date(value) -> date | None:
    m = OEP_DATE.match(str(value or "").strip())
    if not m:
        return None
    month = MONTHS.get(m.group(2).lower())
    if not month:
        return None
    try:
        return date(int(m.group(3)), month, int(m.group(1)))
    except ValueError:
        return None


def normalize_status(value) -> str:
    s = "_".join(str(value or "").strip().lower().split())
    return "cancelled" if s == "canceled" else s or "unknown"
