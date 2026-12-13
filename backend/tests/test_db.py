import ssl

from app.config import Settings
from app.db import connect_args


def test_sqlite_allows_threads():
    assert connect_args("sqlite:///./x.db") == {"check_same_thread": False}


def test_tidb_cloud_gets_tls_and_utf8mb4():
    args = connect_args(
        "mysql+pymysql://u.root:pw@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/probashi"
    )
    assert args["charset"] == "utf8mb4"
    assert isinstance(args["ssl"], ssl.SSLContext)
    assert args["ssl"].verify_mode == ssl.CERT_REQUIRED


def test_local_mysql_skips_tls():
    assert "ssl" not in connect_args("mysql+pymysql://root@127.0.0.1:4000/test")


def test_explicit_ssl_query_is_left_alone():
    url = "mysql+pymysql://u:p@db.example.com:4000/x?ssl_ca=/etc/ssl/cert.pem"
    assert "ssl" not in connect_args(url)


def test_postgres_gets_no_extra_args():
    assert connect_args("postgresql+psycopg://u:p@db.example.com/x") == {}


def test_plain_mysql_url_uses_pymysql():
    url = Settings(database_url="mysql://u:p@h:4000/x").sqlalchemy_url
    assert url.startswith("mysql+pymysql://")
