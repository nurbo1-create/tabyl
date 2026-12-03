# #55 тәжірибесі: қызыл CI бар PR-ды біріктіруге бола ма? Бұл тест әдейі құлайды.
# PR біріктірілмей жабылады, файл келесі коммитте жойылады.


def test_branch_protection_probe_fails_on_purpose():
    assert 1 == 2, "#55: branch protection тексеруі үшін әдейі қызыл тест"
