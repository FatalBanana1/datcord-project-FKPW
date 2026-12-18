from flask.cli import AppGroup
from .users import seed_users, undo_users
from .servers import seed_servers, undo_servers
from .channels import seed_channels, undo_channels
from .server_members import seed_server_members, undo_server_members
from .channel_messages import seed_channel_messages, undo_channel_messages
from .friendships import seed_friendships, undo_friendships
from .direct_messages import seed_direct_messages, undo_direct_messages

from app.models import db, User, environment
import click

# Creates a seed group to hold our commands
# So we can type `flask seed --help`
seed_commands = AppGroup("seed")


# Creates the `flask seed all` command
@seed_commands.command("all")
def seed():
    if environment == "production":
        raise click.ClickException("Demo data is for development only.")
    if db.session.scalar(db.select(User.id).limit(1)):
        click.echo("Keeping existing Datcord data.")
        return
    populate()


def populate():
    """Create the entire demo in a single transaction."""
    seed_users()
    seed_friendships()
    seed_servers()
    seed_channels()
    seed_server_members()
    seed_channel_messages()
    seed_direct_messages()
    db.session.commit()
    click.echo("Datcord demo created.")


# Creates the `flask seed undo` command
@seed_commands.command("undo")
def undo():
    if environment == "production":
        raise click.ClickException("Demo cleanup is disabled in production.")
    undo_direct_messages()
    undo_channel_messages()
    undo_server_members()
    undo_channels()
    undo_servers()
    undo_friendships()
    undo_users()
