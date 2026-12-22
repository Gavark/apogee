# Leçons

## Panneaux (Sheet) : tester le défilement au doigt (2026-12-22)
- Erreur : la liste des accords avait été vérifiée à la molette ; sur téléphone, le glissement faisait défiler la page derrière le panneau (fin de liste atteinte, ou réponse courte qui tient à l'écran).
- Règle : pour tout panneau ou zone qui défile, vérifier au doigt avec de vrais événements tactiles (Chromium, `Input.dispatchTouchEvent` via CDP, émulation mobile), y compris en butée haute et basse et avec un contenu court. La molette et `Input.synthesizeScrollGesture` ne reproduisent pas le problème.

## Dependabot : vérifier l'état de la PR avant de la tester (2026-12-22)
- Erreur : la PR 32 avait été testée alors qu'elle était fermée et remplacée par la 34.
- Règle : lire `state` (et la date de mise à jour) d'une PR avant de la tester ou de proposer de la fusionner, et fusionner avec `--match-head-commit <sha complet testé>`.
