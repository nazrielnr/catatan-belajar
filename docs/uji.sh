A=https://catatan-belajar-api.anonymousblack987.workers.dev
S=$RANDOM$RANDOM
j(){ curl -s -w '\n[HTTP %{http_code}]\n' -H 'Content-Type: application/json' "$@"; }
tok(){ python3 -c "import sys,json;print(json.loads(sys.stdin.read().split('\n[HTTP')[0])['token'])"; }
echo "## Registrasi dua akun uji"
RA=$(j -X POST $A/auth/register -d "{\"email\":\"uji-a-$S@example.com\",\"name\":\"Uji A\",\"password\":\"kata-sandi-A1\"}"); echo "$RA" | sed 's/"token":"[^"]*"/"token":"<disembunyikan>"/'
RB=$(j -X POST $A/auth/register -d "{\"email\":\"uji-b-$S@example.com\",\"name\":\"Uji B\",\"password\":\"kata-sandi-B1\"}"); echo "$RB" | sed 's/"token":"[^"]*"/"token":"<disembunyikan>"/'
TA=$(echo "$RA"|tok); TB=$(echo "$RB"|tok)
echo "## A membuat catatan"
NA=$(j -X POST $A/notes -H "Authorization: Bearer $TA" -d '{"title":"Hukum Newton","content":"Gaya sama dengan massa kali percepatan. Benda diam tetap diam kecuali ada gaya luar.","subject":"Fisika"}'); echo "$NA"
ID=$(echo "$NA"|python3 -c "import sys,json;print(json.loads(sys.stdin.read().split('\n[HTTP')[0])['id'])")
echo "## B membuat catatan"
j -X POST $A/notes -H "Authorization: Bearer $TB" -d '{"title":"Fotosintesis","content":"Tumbuhan mengubah cahaya matahari, air, dan karbon dioksida menjadi glukosa dan oksigen.","subject":"Biologi"}'
echo "## A membaca catatannya sendiri"; j $A/notes/$ID -H "Authorization: Bearer $TA"
echo "## A mengubah catatannya sendiri"; j -X PUT $A/notes/$ID -H "Authorization: Bearer $TA" -d '{"title":"Hukum Newton (revisi)","content":"F = m a. Hukum I: kelembaman. Hukum III: aksi-reaksi.","subject":"Fisika"}'
echo "## B membaca catatan A (harus 404)"; j $A/notes/$ID -H "Authorization: Bearer $TB"
echo "## B mengubah catatan A (harus 404)"; j -X PUT $A/notes/$ID -H "Authorization: Bearer $TB" -d '{"title":"diretas","content":"diretas","subject":"x"}'
echo "## B menghapus catatan A (harus 404)"; j -X DELETE $A/notes/$ID -H "Authorization: Bearer $TB"
echo "## Daftar catatan B (tidak memuat catatan A)"; j $A/notes -H "Authorization: Bearer $TB" | python3 -c "import sys;t=sys.stdin.read();print('ada id A:',\"$ID\" in t)"
echo "## A masih punya catatannya (judul tidak berubah oleh B)"; j $A/notes/$ID -H "Authorization: Bearer $TA" | grep -o '"title":"[^"]*"'
echo "## Tanpa token (harus 401)"; j $A/notes
echo "## Pencarian semantik oleh A (tambah beberapa catatan)"
for t in "Mitokondria|Mitokondria adalah organel penghasil energi ATP dalam sel.|Biologi" "Integral|Integral menghitung luas daerah di bawah kurva fungsi.|Matematika" "Revolusi Prancis|Revolusi tahun 1789 menjatuhkan monarki dan melahirkan republik.|Sejarah"; do IFS='|' read ti co su <<<"$t"; j -X POST $A/notes -H "Authorization: Bearer $TA" -d "{\"title\":\"$ti\",\"content\":\"$co\",\"subject\":\"$su\"}" >/dev/null; done
for q in "benda bergerak karena dorongan" "bagaimana sel menghasilkan tenaga" "luas di bawah grafik" "kejatuhan raja di Eropa" "resep nasi goreng"; do echo "### query: $q"; j -X POST $A/search -H "Authorization: Bearer $TA" -d "{\"query\":\"$q\"}" | python3 -c "
import sys,json;t=sys.stdin.read().split('\n[HTTP')[0];d=json.loads(t)
for h in (d if isinstance(d,list) else d.get('results',d.get('hits',[]))): print('  %.3f  %s'%(h['score'],h['title']))"; done
echo "## Beban ~50 request"
for i in $(seq 1 20); do curl -s -o /dev/null $A/health; done
for i in $(seq 1 15); do curl -s -o /dev/null -H "Authorization: Bearer $TA" $A/notes; done
for i in $(seq 1 8); do curl -s -o /dev/null -H "Authorization: Bearer $TA" $A/me; done
for i in $(seq 1 4); do curl -s -o /dev/null -X POST -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"query":"gaya"}' $A/search; done
for i in $(seq 1 3); do curl -s -o /dev/null $A/tidak-ada; done
echo "50 request terkirim"; j $A/metrics | head -c 1500
