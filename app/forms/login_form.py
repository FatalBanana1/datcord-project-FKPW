from flask_wtf import FlaskForm
from wtforms import StringField, PasswordField
from wtforms.validators import DataRequired, Length, ValidationError

from app.models import db, User


def normalize_email(value):
    return value.strip().lower() if isinstance(value, str) else ""


class LoginForm(FlaskForm):
    email = StringField("Email", filters=[normalize_email], validators=[DataRequired(), Length(max=255)])
    password = PasswordField("Password", validators=[DataRequired(), Length(max=256)])

    def validate_password(self, field):
        self.user = User.query.filter(db.func.lower(User.email) == self.email.data).first()
        if not self.user or not self.user.check_password(field.data):
            raise ValidationError("Invalid credentials.")
