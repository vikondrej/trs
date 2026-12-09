import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { requestPersistence } from './data/db'
import Catalog from './pages/Catalog'
import PlantDetail from './pages/PlantDetail'
import PlantForm from './pages/PlantForm'
import Beds from './pages/Beds'
import BedEditor from './pages/BedEditor'
import Settings from './pages/Settings'
import PhotoCheck from './pages/PhotoCheck'
import Moodboards from './pages/Moodboards'
import MoodboardEditor from './pages/MoodboardEditor'
import MoodboardPrint from './pages/MoodboardPrint'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import { RouteBackFab } from './components/BackFab'
import ScrollMemory from './components/ScrollMemory'
import { IconLibrary, IconMoodboard, IconPlanner, IconProject, IconSettings } from './components/Icons'

export default function App() {
  useEffect(() => {
    requestPersistence()
  }, [])

  return (
    <HashRouter>
      <ScrollMemory />
      <div className="app">
        <main>
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/rostlina/nova" element={<PlantForm />} />
            <Route path="/rostlina/:id" element={<PlantDetail />} />
            <Route path="/rostlina/:id/upravit" element={<PlantForm />} />
            <Route path="/zahony" element={<Beds />} />
            <Route path="/zahony/:id" element={<BedEditor />} />
            <Route path="/moodboardy" element={<Moodboards />} />
            <Route path="/moodboardy/:id" element={<MoodboardEditor />} />
            <Route path="/moodboardy/:id/tisk" element={<MoodboardPrint />} />
            <Route path="/projekty" element={<Projects />} />
            <Route path="/projekty/:id" element={<ProjectDetail />} />
            <Route path="/nastaveni" element={<Settings />} />
            <Route path="/fotky-kontrola" element={<PhotoCheck />} />
          </Routes>
        </main>
        <RouteBackFab />
        <nav className="tabbar">
          <NavLink to="/" end>
            <span className="badge"><IconLibrary /></span>
            Knihovna
          </NavLink>
          <NavLink to="/zahony">
            <span className="badge"><IconPlanner /></span>
            Plánovač
          </NavLink>
          <NavLink to="/moodboardy">
            <span className="badge"><IconMoodboard /></span>
            Palety
          </NavLink>
          <NavLink to="/projekty">
            <span className="badge"><IconProject /></span>
            Projekt
          </NavLink>
          <NavLink to="/nastaveni">
            <span className="badge"><IconSettings /></span>
            Nastavení
          </NavLink>
        </nav>
      </div>
    </HashRouter>
  )
}
