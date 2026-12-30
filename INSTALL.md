# Hortus Librorum: cách dựng phòng đọc trong Claude của chính bạn

Tệp này viết cho Claude. Người bạn đang giúp vừa nhận gói này và muốn có đúng căn phòng đọc ấy dưới dạng một trang
riêng tư (artifact) trong tài khoản Claude của họ, với tủ sách riêng lấy từ Google Drive của họ.
Hãy làm lần lượt từng bước. Nói tiếng Việt với họ. Giữ trang ở chế độ riêng tư: không chia sẻ, không công khai,
và không gợi ý việc đó.

Người dùng sẽ có: một thư viện 3D với 14 nơi ngồi đọc, 183 cuốn kinh điển đã hết bản quyền, nhật ký đọc, hai giọng
đọc chạy ngay trên máy, từ điển Anh Việt, máy hát đĩa, và các kệ dành cho sách PDF của riêng họ.
Mọi thứ họ đọc, tô bút và ghi chép được trang lưu trong chính tài khoản của họ (đường dẫn cơ sở dữ liệu
`data/users/<mã của riêng họ>/`), tách khỏi mọi người khác. Trong gói không có gì của người đã làm ra căn phòng.

## Cần có

- Các công cụ artifact của claude.ai: `publish_files`, `upload_asset`, `declare_capabilities`, `read_declaration`,
  `get_artifact`, `list_files` (tên bắt đầu bằng `mcp__claude-artifacts__`). Thiếu chúng thì không cài được: hãy nói
  rõ với người dùng và dừng lại.
- Một cửa sổ lệnh có `python3` (từ 3.8) và `tar`, cùng khoảng 1,5 GB đĩa trống.
- Không bắt buộc, dành cho sách riêng: kết nối Google Drive.
- Gói gồm: tệp này, `LICENCES.md`, `BOOKS.md`, `manifest.json`, `capabilities.json`, `capabilities-no-drive.json`,
  `placeholder.html`, thư mục `tools/`, thư mục `site/` và thư mục `assets/`.

Giới hạn cần nhớ: một artifact chứa tối đa 512 tệp (trang có 389) và 1 GiB ảnh, âm thanh (gói cần 143 MB, hoặc
499 MB nếu lấy cả bản thu giọng đọc). Một lần gọi `publish_files` nhận tối đa 256 tệp và 64 MiB; một lần gọi
`upload_asset` nhận 25 tệp và 64 MiB. Các công cụ trong `tools/` đã chia sẵn công việc thành những lần gọi vừa mức.
Các công cụ ấy in thông báo bằng tiếng Anh; đó là lời cho Claude đọc, người dùng không cần xem.

## 0. Hỏi hai câu, rồi làm một mạch

1. "Bạn có muốn nghe sẵn giọng đọc đã thu cho 19 cuốn (thêm khoảng 360 MB, cài lâu hơn chừng 10 phút) không? Nếu
   không, giọng đọc vẫn chạy trên máy của bạn, chỉ cần chờ vài giây khi bắt đầu nghe."
   Nếu họ không trả lời: không lấy bản thu.
2. "Bạn có thư mục sách PDF trên Google Drive muốn đưa lên kệ không? Gửi mình đường dẫn thư mục."
   Việc này làm sau cũng được (bước 7), nên đừng chờ.

## 1. Lấy gói về

Chọn một thư mục làm việc trống `W` nằm trong thư mục mà công cụ đọc tệp của bạn được phép đọc (thư mục làm việc
của phiên): `publish_files` và `upload_asset` từ chối đường dẫn nằm ngoài, chẳng hạn `/tmp` hay `/root`. Đừng dùng
thư mục đang đồng bộ. Mọi lần gọi công cụ đều dùng đường dẫn tuyệt đối.

Kho này chứa sẵn gói ở dạng đã giải nén: `site/` (389 tệp, 221 MB) và `assets/` (202 tệp, 499 MB, trong đó 116 tệp
là bản thu giọng đọc không bắt buộc). Tải cả kho về làm `W` (đường dẫn kho là đường dẫn người dùng đã đưa cho bạn):

```bash
git clone --depth 1 <đường dẫn kho> W && cd W
python3 tools/check.py site assets
```

Nếu `git clone` bị từ chối, tải tệp nén của nhánh `main` từ GitHub rồi giải nén ra `W`. Nếu người dùng không lấy
bản thu giọng đọc, các bước sau thêm `--no-recordings` như đã ghi; không cần xoá gì trong `assets/`.

`check.py` phải kết thúc bằng dòng `package whole`. Nếu nó báo thiếu hoặc sai tệp, hãy tải lại kho, đừng đi tiếp.
Không sửa, không định dạng lại, không nén lại bất kỳ tệp nào trong `site/` và `assets/`: nhiều tệp `.png` ở đó là
hộp chứa dữ liệu chứ không phải ảnh, chỉ cần một công cụ ảnh chạm vào là hỏng.

## 2. Tạo artifact riêng tư

Gọi `publish_files` không kèm `slug`: `title` "Hortus Librorum", `icon` "book",
`files` = `[{"as": "index.html", "path": "<W>/placeholder.html"}]`.
Giữ lại `slug` và mã phiên bản nó trả về. Artifact này chỉ riêng người dùng thấy; cứ để như vậy.
Nếu họ đã có một artifact cùng tên, thêm một chữ vào tên để họ phân biệt.

## 3. Khai báo những gì trang được dùng

Gọi `read_declaration` với slug, rồi `declare_capabilities` với phiên bản đó làm `base_version` và
`capabilities` = đúng nội dung tệp `capabilities.json`.
Nếu bị từ chối vì máy chủ Google Drive (người dùng chưa kết nối Drive), dùng `capabilities-no-drive.json` và báo
họ một dòng rằng sách Drive của họ sẽ cần kết nối ấy về sau. Giữ lại mã phiên bản mới. Câu trả lời còn nêu một
phiên bản "runtime contract"; nó là gì thì cứ để nguyên.

## 4. Tải ảnh, âm thanh và chữ sách lên (assets)

```bash
python3 tools/batches.py assets <W>/assets [--no-recordings]   # ghi ra assets-batches.json
mkdir ids
```

`assets-batches.json` là danh sách các lần gọi: 4 lần nếu không có bản thu, 11 lần nếu có. Với lần gọi thứ N
(01, 02, ...), gọi `upload_asset` với slug và `files` = đúng phần tử ấy, không đổi gì. Câu trả lời cho mỗi tệp một
`opaque_id`, theo đúng thứ tự đã gửi. Ghi các mã ấy, mỗi dòng một mã, đúng thứ tự, vào `ids/NN.txt` trước khi gọi
lần kế (hoặc dán nguyên câu trả lời JSON vào tệp đó: `mkmap.py` sẽ tự ghép từng tệp theo sha256). Chép mã thật cẩn
thận: sai một ký tự là một bức ảnh bị đen. Gọi lần lượt từng lần. Lần nào lỗi thì gọi lại đúng lần đó, không bỏ qua.
Sau đó:

```bash
python3 tools/mkmap.py assets-batches.json ids      # ghi ra map.json
python3 tools/remap.py site map.json [--no-recordings]
```

`remap.py` viết các mã mới vào trang và làm lại `site/do.json`. Nó phải kết thúc bằng dòng `files rewritten: ...`.
Chỉ chạy một lần. Nếu nó dừng vì lỗi, sửa điều nó nêu (thường là một tệp ids thiếu dòng), trả `site/` về nguyên trạng bằng `git checkout -- site`
rồi chạy lại.

## 5. Sách riêng của người dùng (bỏ qua nếu họ chưa đưa thư mục Drive; bước 7 làm sau)

Dùng kết nối Google Drive để liệt kê các tệp PDF trong thư mục họ nêu (kể cả thư mục con). Chỉ dùng thông tin từ
danh sách; không tải sách về. Viết `books.json`:

```json
[{"id": "<mã tệp Drive>", "title": "Tên sách", "author": "Tác giả", "lang": "vi", "bytes": 1234567}]
```

- `title`, `author`: lấy từ tên tệp, bỏ đuôi tệp, tên trang web, dấu gạch dưới; không rõ tác giả thì để trống.
  Tuyệt đối không bịa.
- `lang`: ngôn ngữ của sách (`vi`, `en`, `fr`...), đoán theo tên sách.
- Không bắt buộc: `"pages"`, `"scan": true` cho PDF là ảnh chụp từng trang, và `"bay": "<tên tủ sách>"`. Chạy
  `python3 tools/drive_shelves.py site --bays` để xem 31 tủ sách, phòng của từng tủ và số chỗ còn trống, rồi xếp mỗi
  cuốn vào tủ có chủ đề hợp nhất. Cuốn không ghi `bay` sẽ vào tủ còn trống nhiều nhất.

```bash
python3 tools/drive_shelves.py site books.json
```

Kệ nhận tối đa 999 cuốn từ Drive. Chỉ có mã tệp, tên sách, tác giả, ngôn ngữ, dung lượng và số trang đi vào trang;
tệp PDF được lấy từ chính Drive của người dùng, ngay trên máy của họ, lúc họ mở sách. Tệp trên 10 MB không đi qua
kết nối được: khi ấy trang sẽ nhờ họ chọn tệp đó từ máy một lần.

## 6. Đưa căn phòng lên

```bash
python3 tools/batches.py site <W>/site     # ghi ra site-batches.json (5 lần gọi: 200, 75, 100, 7 và 7 tệp)
```

Với từng phần tử theo thứ tự, gọi `publish_files` với `slug`, `base_version` = mã phiên bản lần gọi trước trả về,
`mode` "patch" và `files` = đúng phần tử ấy. Phần tử đầu có `index.html`, thay cho trang chờ. Xong lần cuối, gọi
`get_artifact` và gửi đường dẫn cho người dùng.

Kiểm lại bằng `list_files` với slug: đủ 389 tệp, và `index.html` lớn hơn 10.000 byte. Nếu bạn xem được trang (có
công cụ trình duyệt), cổng vào với tên "Hortus Librorum" phải hiện trong khoảng mười giây; chạm một lần là cổng mở
vào phòng lò sưởi.

Nói với người dùng, vài dòng thôi:
- đường dẫn, và rằng trang chỉ riêng họ thấy;
- lần mở đầu tải khoảng 40 MB, những lần sau nhanh; đẹp nhất trên iPad hoặc máy tính, điện thoại vẫn dùng được;
- "Bản đồ" dẫn tới các nơi khác, "Kệ sách" dẫn tới sách; máy hát và giọng đọc chỉ chạy khi họ chạm vào;
- lần đầu nghe đọc, máy tải giọng một lần (tiếng Việt khoảng 115 MB, tiếng Anh khoảng 330 MB);
- những gì họ đọc, tô và ghi được giữ trong tài khoản của họ và theo họ sang các máy khác;
- nguồn ảnh, âm thanh, nhạc và sách ghi trong trang và trong `LICENCES.md`; căn phòng dành cho việc dùng cá nhân,
  phi thương mại.

## 7. Về sau: thêm hoặc đổi sách riêng

Đọc `kho.json` của artifact (`read_file`), đặt riêng nó vào một thư mục `site/`, viết `books.json` mới gồm TẤT CẢ
sách Drive của họ (công cụ sẽ thay các cuốn Drive nó đã thêm lần trước; 183 cuốn kinh điển vẫn ở nguyên), chạy
`python3 tools/drive_shelves.py site books.json`, rồi đưa đúng một tệp ấy lên bằng `publish_files`
(`slug`, `base_version` lấy từ `get_artifact`, `files` = `[{"as": "kho.json", "path": ".../site/kho.json"}]`).
Ghi chép đọc gắn với số thứ tự của sách, nên giữ nguyên thứ tự những cuốn đã có và thêm cuốn mới vào cuối.

## Không được làm

- Không chia sẻ hay công khai trang, không đưa tệp PDF riêng của người dùng hoặc nội dung của chúng vào trang.
- Không thêm vào `site/` chữ của những cuốn sách còn bản quyền.
- Không sửa mã, câu chữ hay giao diện "cho tốt hơn": người dùng muốn đúng căn phòng ấy.
- Không tự tay xoá asset của artifact; trang gọi chúng theo mã.
- Không bán căn phòng hay dịch vụ dựng trên nó: các bản piano chỉ được phép dùng phi thương mại.

## Khi có trục trặc

- `upload_asset` báo chưa khai báo assets: bước 3 chưa thành; đọc lại khai báo.
- Tải lên bị từ chối vì dung lượng: hạn mức của người dùng đã đầy. Cài bản không có bản thu.
- Trang hiện cổng nhưng một phòng vẫn đen: có mã ảnh chưa được viết lại. Trả `site/` về nguyên trạng bằng `git checkout -- site`, chạy lại
  `remap.py` với đúng `map.json` cũ, rồi đưa lên lại.
- Trang báo không mở được chữ của một cuốn: nhóm `texts` chưa được tải lên hoặc chưa ghép mã; cách chữa như trên.
- Sách Drive không mở: trang chưa được nối với Google Drive, hoặc tệp trên 10 MB (trang sẽ xin tệp từ máy), hoặc
  mã tệp thuộc một tài khoản Google khác.
