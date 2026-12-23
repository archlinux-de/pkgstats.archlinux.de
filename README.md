# pkgstatsd
This project contains the code powering [https://pkgstats.archlinux.de/](https://pkgstats.archlinux.de/),
the Arch Linux package statistics website.

# Dependencies
- [just](https://github.com/casey/just)
- [go](https://go.dev/)
- [pnpm](https://pnpm.io/)

## Optional
- [air](https://github.com/air-verse/air)

# Setup
1. Run `just init` to install dependencies, build and generate fixtures
2. Run `just run` to start the application locally
3. Run `just` for a full list of available commands

# Contributing
## Dev Mode
Run `just dev` to watch for Go, template and frontend changes and rebuild automatically (requires [air](https://github.com/air-verse/air)).

## Tests
For contributing you'll probably want to test your changes at least once
before submitting a pull request. Run `just test` to run all tests.

## Fun Statistics
If you want one or more categories added to the fun statistics, you can either
do so by
1. submitting a pull request or
2. by providing the category and the packages
it should include via the package comparison feature.

Navigate to https://pkgstats.archlinux.de/packages, select the packages and click
"compare". Open an issue and add the link of the comparison page.

TIP: When adding a new package that has multiple potential packages to represent it, choose the package that the user must have installed for that package to run.
For example, the reason the `plasma-workspace` package represents KDE Plasma on [Desktop Environments](https://pkgstats.archlinux.de/fun/Desktop%20Environments/current)
is because this package contains the executables (`/usr/lib/plasma-dbus-run-session-if-needed` and `/usr/bin/startplasma-wayland`) and the desktop entry (`/usr/share/wayland-sessions/plasma.desktop`),
therefore, anyone who really uses KDE Plasma as their DE must definitely have this package installed on their system.
The same logic applies to the other DEs (`gnome-session`, `cinnamon`, `lxde-common`, `budgie-desktop`, etc.).
