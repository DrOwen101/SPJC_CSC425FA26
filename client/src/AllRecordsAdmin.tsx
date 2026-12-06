import AllFaculty from './AllFaculty'
import AllRecords from './AllRecords'

export default function AllRecordsAdmin(){
    return(
        <section className='dashboard-card all-students'>
            <h2>All Records</h2>
            <AllRecords/>
            <AllFaculty/>
        </section>

    )
}