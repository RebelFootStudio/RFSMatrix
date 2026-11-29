# RFSMatrix

Matrix dážď pre [OpenCode](https://opencode.ai). Keď je režim zapnutý, okno chatu s agentom vyplní animovaný zelený dážď a cez neho ostane čitateľné premýšľanie, odpovede aj nástroje.

Rovnaké súbory bežia na Windows x64, Windows ARM64, Linuxe aj macOS — plugin je čistý JavaScript, bez natívneho buildu.

## Funkcie

- Matrix dážď **len v okne chatu** (katakana a čísla, čierne pozadie, približne 12 fps)
- Čitateľné zelené **premýšľanie** s prefixom `≋` (tlmená zelená, kurzíva)
- Čitateľné zelené **odpovede** s prefixom `»` (svetlozelená, tučné)
- Nástroje tyrkysovozelenou, chyby červenou
- Bloky kódu, obsah `write` a zmeny `edit`/patch majú **štandardné farby OpenCode na čiernom pozadí**
- Dlhé správy si zachovajú formátovanie OpenCode: nadpisy, zoznamy, odseky a zalamovanie s odsadením
- Pravý panel, terminál a prompt majú zelenú tému **bez dažďa**
- Raz za minútu dážď vykreslí odtlačok ťapky (striedavo ľavú a pravú), 3 až 7 sekúnd ho podrží a potom sa rozplynie späť do dažďa
- Prepínanie: `/matrix`, `/neo`, alebo `Ctrl+X` a potom `K`
- Okamžitá ukážka ťapky: `/matrix feet`, `/matrix feet left`, `/matrix feet right` (alias `/matrix tapky`)

Keď je režim vypnutý, OpenCode vyzerá a správa sa úplne štandardne. Model overlay nevidí, mení sa iba zobrazenie.

## Požiadavky

- OpenCode **v2.3+** (testované na **2.4.1**)

Plugin sa opiera o **nedokumentované názvy rozloženia TUI**. Budúca verzia OpenCode, ktorá zmení štruktúru TUI, môže rozbiť overlay, hranice dažďa alebo vylúčenie terminálového panela, kým sa plugin neupraví.

## Inštalácia

### Windows (x64 aj ARM64)

Z naklonovaného repozitára, alebo po rozbalení vydania `RFSMatrix-win-x64-arm64.zip`:

```powershell
.\install.ps1
```

Inštalátor skopíruje plugin do `%USERPROFILE%\.config\opencode\plugins\matrix` a tému do `%USERPROFILE%\.config\opencode\themes`. Vypíše zistenú architektúru; x64 aj ARM64 používajú ten istý balík.

### Linux a macOS

```bash
chmod +x install.sh
./install.sh
```

Inštalátor skopíruje plugin do `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/matrix` a tému do `…/themes`.

Po inštalácii OpenCode reštartujte. Režim zapnete príkazom `/matrix` alebo skratkou `Ctrl+X` a potom `K`.

## Príkazy

| Príkaz | Účinok |
| --- | --- |
| `/matrix` alebo `/neo` | Zapne/vypne |
| `/matrix on` / `/matrix off` | Natvrdo zapne alebo vypne |
| `Ctrl+X` a potom `K` | Prepne |
| `Ctrl+P` → „Matrix rezim: zapnut/vypnut“ | Prepne z palety príkazov |
| `/matrix feet` alebo `/matrix tapky` | Hneď ukáže ťapku (striedavo ľavú/pravú) |
| `/matrix feet left` / `/matrix feet right` | Ukáže konkrétnu ťapku |

Stav sa pamätá aj po reštarte a platí pre všetky otvorené okná OpenCode.

Súbory stavu (vznikajú za behu, nie sú súčasťou tohto repozitára):

- `~/.local/state/opencode/matrix-state.json` — stav zapnuté/vypnuté (ak je nastavené `XDG_STATE_HOME`, použije sa to; na Windowse ide o `%USERPROFILE%\.local\state\opencode\`)
- `~/.local/state/opencode/matrix-plugin.log` — log pluginu

## Odstránenie

`/matrix off`, potom zmažte priečinok `plugins/matrix` v konfiguračnom priečinku OpenCode.

## Snímky

![Odtlačok ľavej ťapky v Matrix daždi](screenshots/matrix-feet-left.png)

## Licencia

[MIT](LICENSE)
