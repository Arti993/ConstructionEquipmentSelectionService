# Gitflow без pull requests

main содержит выпущенные версии. dev служит интеграционной веткой.
feature/\* создаются от dev и вливаются с сохранением merge-коммита.

```sh
git checkout dev
git checkout -b feature/descriptive-name
# Implement the feature and run relevant checks.
git add <files>
git commit -m "feat(scope): describe working behavior"
git checkout dev
git merge --no-ff feature/descriptive-name
```

Для выпуска создаётся release/X.Y.Z от dev. В ней фиксируются версия и changelog.
Затем release вливается в main, создаётся аннотированный тег vX.Y.Z,
и release возвращается в dev. Исправления проходят через fix/\*.
Pull requests и squash-merges не используются. Уже опубликованную историю
обычной разработки не переписываем.

Сообщения коммитов описывают реальное изменение. Отдельная фича не смешивается с
несвязанной чисткой; исправления сопровождаются проверкой воспроизводимого случая.
