import React, { Component } from 'react'
import Banner from '../components/Banner/Banner'
import Catalog from '../components/Catalog/Catalog'
import ListCatalog from '../components/ListCatalog/ListCatalog'

export default class welcome extends Component {
  render() {
    return (
      <div className='welcome'>
        <Banner />
        <ListCatalog />
      </div>
    )
  }
}
