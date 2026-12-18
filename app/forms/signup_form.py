from flask_wtf import FlaskForm
from wtforms import StringField, PasswordField
from wtforms.validators import DataRequired, Length, Regexp, ValidationError

from app.models import db, User
from .login_form import normalize_email


class SignUpForm(FlaskForm):
    username = StringField("Username", filters=[lambda s: s.strip() if isinstance(s, str) else ""],
                           validators=[DataRequired(), Length(min=2, max=40)])
    email = StringField("Email", filters=[normalize_email], validators=[
        DataRequired(), Length(max=255), Regexp(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", message="Enter a valid email.")
    ])
    password = PasswordField("Password", validators=[DataRequired(), Length(min=8, max=256)])

    def validate_email(self, field):
        if User.query.filter(db.func.lower(User.email) == field.data).first():
            raise ValidationError("Email address is already in use.")

    def validate_username(self, field):
        if User.query.filter(db.func.lower(User.username) == field.data.lower()).first():
            raise ValidationError("Username is already in use.")
