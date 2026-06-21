const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/image', async (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).send('Keine URL');
  try {
    const resp = await axios.get(url, { responseType: 'arraybuffer', headers: { 'Referer': 'https://onepiece.tube/' } });
    res.set('Content-Type', resp.headers['content-type']);
    res.send(resp.data);
  } catch (e) { res.status(500).send('Fehler'); }
});

app.get('/mdimage', async (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).send('Keine URL');
  try {
    const resp = await axios.get(url, { responseType: 'arraybuffer', headers: { 'Referer': 'https://mangadex.org/' } });
    res.set('Content-Type', resp.headers['content-type']);
    res.send(resp.data);
  } catch (e) { res.status(500).send('Fehler'); }
});

app.get('/search', async (req, res) => {
  const q = req.query.q;
  try {
    const r = await axios.get('https://api.mangadex.org/manga?title=' + encodeURIComponent(q) + '&limit=10&includes[]=cover_art&contentRating[]=safe');
    const results = r.data.data.map(m => {
      const cover = m.relationships.find(rel => rel.type === 'cover_art');
      const coverUrl = cover ? 'https://uploads.mangadex.org/covers/' + m.id + '/' + cover.attributes.fileName + '.256.jpg' : null;
      const tags = m.attributes.tags.map(t => t.attributes.name.en);
      return { id: m.id, title: m.attributes.title.en || Object.values(m.attributes.title)[0], cover: coverUrl, status: m.attributes.status, year: m.attributes.year, tags: tags };
    });
    res.json(results);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/details', async (req, res) => {
  const id = req.query.id;
  try {
    const r = await axios.get('https://api.mangadex.org/manga/' + id + '?includes[]=cover_art');
    const m = r.data.data;
    const cover = m.relationships.find(rel => rel.type === 'cover_art');
    const coverUrl = cover ? 'https://uploads.mangadex.org/covers/' + m.id + '/' + cover.attributes.fileName + '.512.jpg' : null;
    const desc = m.attributes.description.de || m.attributes.description.en || m.attributes.description['pt-br'] || m.attributes.description.fr || 'Keine Beschreibung verfuegbar.';
    const tags = m.attributes.tags.map(t => t.attributes.name.en);
    res.json({ id: m.id, title: m.attributes.title.en || Object.values(m.attributes.title)[0], cover: coverUrl, status: m.attributes.status, year: m.attributes.year, description: desc, tags: tags });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/genre', async (req, res) => {
  const tag = req.query.tag;
  try {
    const tagsR = await axios.get('https://api.mangadex.org/manga/tag');
    const found = tagsR.data.data.find(t => t.attributes.name.en.toLowerCase() === tag.toLowerCase());
    if (!found) return res.json([]);
    const r = await axios.get('https://api.mangadex.org/manga?includedTags[]=' + found.id + '&order[followedCount]=desc&limit=20&includes[]=cover_art&contentRating[]=safe');
    const results = r.data.data.map(m => {
      const cover = m.relationships.find(rel => rel.type === 'cover_art');
      const coverUrl = cover ? 'https://uploads.mangadex.org/covers/' + m.id + '/' + cover.attributes.fileName + '.256.jpg' : null;
      const tags = m.attributes.tags.map(t => t.attributes.name.en);
      return { id: m.id, title: m.attributes.title.en || Object.values(m.attributes.title)[0], cover: coverUrl, status: m.attributes.status, year: m.attributes.year, tags: tags };
    });
    res.json(results);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/similar', async (req, res) => {
  const id = req.query.id;
  try {
    const detailR = await axios.get('https://api.mangadex.org/manga/' + id);
    const tags = detailR.data.data.attributes.tags.slice(0, 3).map(t => t.id);
    if (!tags.length) return res.json([]);
    const tagParams = tags.map(t => 'includedTags[]=' + t).join('&');
    const r = await axios.get('https://api.mangadex.org/manga?' + tagParams + '&order[followedCount]=desc&limit=10&includes[]=cover_art&contentRating[]=safe');
    const results = r.data.data
      .filter(m => m.id !== id)
      .slice(0, 6)
      .map(m => {
        const cover = m.relationships.find(rel => rel.type === 'cover_art');
        const coverUrl = cover ? 'https://uploads.mangadex.org/covers/' + m.id + '/' + cover.attributes.fileName + '.256.jpg' : null;
        const mTags = m.attributes.tags.map(t => t.attributes.name.en);
        return { id: m.id, title: m.attributes.title.en || Object.values(m.attributes.title)[0], cover: coverUrl, status: m.attributes.status, year: m.attributes.year, tags: mTags };
      });
    res.json(results);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/chapters', async (req, res) => {
  const mangaId = req.query.id;
  try {
    const r = await axios.get('https://api.mangadex.org/chapter?manga=' + mangaId + '&translatedLanguage[]=de&translatedLanguage[]=en&order[chapter]=desc&limit=100');
    const chapters = r.data.data.map(c => ({ id: c.id, chapter: c.attributes.chapter, title: c.attributes.title, lang: c.attributes.translatedLanguage, pages: c.attributes.pages, date: c.attributes.publishAt ? c.attributes.publishAt.split('T')[0] : '' }));
    res.json(chapters);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/latest-chapter', async (req, res) => {
  const mangaId = req.query.id;
  try {
    const r = await axios.get('https://api.mangadex.org/chapter?manga=' + mangaId + '&order[chapter]=desc&limit=1&translatedLanguage[]=de&translatedLanguage[]=en');
    const ch = r.data.data[0];
    if (!ch) return res.json(null);
    res.json({ chapter: ch.attributes.chapter, title: ch.attributes.title, date: ch.attributes.publishAt });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/pages', async (req, res) => {
  const chapterId = req.query.id;
  try {
    const r = await axios.get('https://api.mangadex.org/at-home/server/' + chapterId);
    const base = r.data.baseUrl;
    const hash = r.data.chapter.hash;
    const pages = r.data.chapter.data.map(p => base + '/data/' + hash + '/' + p);
    res.json(pages);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/trending', async (req, res) => {
  try {
    const r = await axios.get('https://api.mangadex.org/manga?order[followedCount]=desc&limit=10&includes[]=cover_art&contentRating[]=safe');
    const results = r.data.data.map(m => {
      const cover = m.relationships.find(rel => rel.type === 'cover_art');
      const coverUrl = cover ? 'https://uploads.mangadex.org/covers/' + m.id + '/' + cover.attributes.fileName + '.256.jpg' : null;
      const tags = m.attributes.tags.map(t => t.attributes.name.en);
      return { id: m.id, title: m.attributes.title.en || Object.values(m.attributes.title)[0], cover: coverUrl, status: m.attributes.status, year: m.attributes.year, tags: tags };
    });
    res.json(results);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(3000, () => console.log('Yomeru Server laeuft auf Port 3000!'));