# 대화 턴 북마크 · Turn bookmarks

질문 하나와 그에 대한 답변을 한 **턴**으로 북마크합니다. 답변 아래 **복사·피드백과 같은 버튼 줄**의 북마크 아이콘을 눌러 추가하거나 해제하세요. 확정 답변 없이 끝난 턴의 아이콘은 해당 턴 끝에 따로 표시됩니다. 입력창 근처의 **북마크** 목록에서 항목을 선택하면 이전 기록을 불러온 뒤 **그 턴의 처음이 화면 위쪽에 오도록 스크롤**하고, 질문부터 답변까지 **턴 전체 영역이 잠깐 반투명하게 강조**되어 어느 대화인지 바로 알 수 있습니다. 화면보다 긴 턴에서는 답변 버튼 줄이 화면 밖으로 나가므로 포커스는 입력창의 북마크 버튼에 남습니다. 턴의 행이 화면에 없으면 답변 버튼 줄에 작은 링이 대신 표시됩니다. 목록에서 `×`를 눌러 바로 해제할 수도 있습니다.

북마크는 세션별로 최대 200개까지 DSH 호스트에 저장됩니다. 같은 호스트 프로필과 세션을 다시 열면 북마크를 볼 수 있습니다. 세션을 포크해도 북마크는 복사되지 않으며, 저장소에 대화 본문을 별도로 복제하지 않습니다. 다른 탭이나 기기에서 변경한 내용은 목록을 다시 열 때 가져옵니다.

This bundle targets DSH Web `0.2.2-rc.5` with Chat, turn-outline projections, and Host storage. Use the bookmark icon below a completed turn and the **Bookmarks** control near the composer. The list loads older history on demand, scrolls the bookmarked turn to the top of the transcript, then briefly washes the whole turn. The `turn_bookmarks` agent tool uses the same storage operations when available in the agent preset.

To install from the local checkout, open **Plugins → Add plugin** and choose this bundle's directory. Run `npm test` in that directory to exercise the shared storage operations.
